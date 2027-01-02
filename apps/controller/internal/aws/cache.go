package aws

// The S3 cache of the AWS machines (CRSP929): one bucket in the connected account and region, off by default. Turning it
// on makes, tags and sets the lifecycle of the bucket; turning it off deletes the bucket and its files. crsp touches only
// a bucket that carries its own tag.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

const keyCache = secrets.Key("crsp/aws/cache")

// Cache states the API shows.
const (
	CacheOff      = "off"
	CacheMaking   = "making"
	CacheReady    = "ready"
	CacheEmptying = "emptying"
	CacheRemoving = "removing"
)

// The defaults and bounds of the cache.
const (
	DefaultCacheCapGB      = 20
	DefaultCacheExpireDays = 30
	maxCacheCapGB          = 1000
	maxCacheExpireDays     = 365
)

// CacheParts are the top folders of the bucket, in the order the page shows them.
var CacheParts = []string{"git", "deps", "build"}

// sizeFresh is how long a listing of the bucket is used again: listing costs money and time.
const sizeFresh = 5 * time.Minute

// Errors of the cache.
var (
	ErrCacheDenied  = errors.New("the AWS role may not use S3")
	ErrBucketNotOur = errors.New("the bucket exists and crsp did not make it")
	ErrCacheBusy    = errors.New("the S3 cache is changing now")
	ErrCacheOff     = errors.New("the S3 cache is off")
	ErrCacheLimits  = errors.New("the size limit is 1 to 1000 GB and the days are 1 to 365")
)

// CacheSettings is what the owner saved. Pending means crsp made the bucket and has not tagged it yet.
type CacheSettings struct {
	Enabled    bool `json:"enabled"`
	Pending    bool `json:"pending,omitempty"`
	CapGB      int  `json:"cap_gb"`
	ExpireDays int  `json:"expire_days"`
}

// CacheView is the cache as the page shows it.
type CacheView struct {
	CacheSettings
	State     string
	Bucket    string
	Region    string
	SizeBytes int64
	// Parts holds the bytes of each of CacheParts.
	Parts map[string]int64
}

// cacheRun is what lives only in memory: the change that runs now and the last listing.
type cacheRun struct {
	mu    sync.Mutex
	busy  string
	at    time.Time
	size  int64
	parts map[string]int64
}

// BucketName is the name of the cache bucket of an account and region.
func BucketName(account, region string) string { return "crsp-cache-" + account + "-" + region }

func (s *Store) cacheSettings(ctx context.Context) (CacheSettings, error) {
	c := CacheSettings{CapGB: DefaultCacheCapGB, ExpireDays: DefaultCacheExpireDays}
	b, err := s.Secrets.Get(ctx, keyCache)
	if errors.Is(err, secrets.ErrNotFound) {
		return c, nil
	}
	if err != nil {
		return c, err
	}
	return c, json.Unmarshal(b, &c)
}

func (s *Store) saveCache(ctx context.Context, c CacheSettings) error {
	b, err := json.Marshal(c)
	if err != nil {
		return err
	}
	return s.Secrets.Put(ctx, keyCache, b)
}

// beginCache marks one change as running; a second one is refused.
func (s *Service) beginCache(state string) error {
	s.cache.mu.Lock()
	defer s.cache.mu.Unlock()
	if s.cache.busy != "" {
		return ErrCacheBusy
	}
	s.cache.busy = state
	return nil
}

func (s *Service) endCache() {
	s.cache.mu.Lock()
	defer s.cache.mu.Unlock()
	s.cache.busy, s.cache.at = "", time.Time{}
}

func (s *Service) cacheTarget(ctx context.Context) (Connection, CacheSettings, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return c, CacheSettings{}, err
	}
	if (c.State != Connected && c.State != Expiring) || c.Account == "" {
		return c, CacheSettings{}, ErrNotConnected
	}
	set, err := s.Store.cacheSettings(ctx)
	return c, set, err
}

// Cache returns the cache with its size. A bucket that cannot be listed now shows the last listing.
func (s *Service) Cache(ctx context.Context) (CacheView, error) {
	c, set, err := s.cacheTarget(ctx)
	if err != nil {
		return CacheView{}, err
	}
	v := CacheView{CacheSettings: set, State: CacheOff, Bucket: BucketName(c.Account, c.Region), Region: c.Region, Parts: map[string]int64{}}
	if set.Enabled {
		v.State = CacheReady
	}
	s.cache.mu.Lock()
	busy, fresh := s.cache.busy, !s.cache.at.IsZero() && s.Deps.now().Sub(s.cache.at) < sizeFresh
	s.cache.mu.Unlock()
	if busy != "" {
		v.State = busy
	}
	if set.Enabled && busy == "" && !fresh {
		if cr, err := s.Deps.Creds.Session(ctx, c); err == nil {
			if objs, err := s.listAll(ctx, cr, c.Region, v.Bucket); err == nil {
				s.keepSize(objs)
			}
		}
	}
	s.cache.mu.Lock()
	defer s.cache.mu.Unlock()
	if set.Enabled && busy != CacheMaking {
		v.SizeBytes = s.cache.size
		for k, n := range s.cache.parts {
			v.Parts[k] = n
		}
	}
	return v, nil
}

func (s *Service) keepSize(objs []S3Object) {
	parts := map[string]int64{}
	var total int64
	for _, o := range objs {
		total += o.Size
		top, _, _ := strings.Cut(o.Key, "/")
		parts[top] += o.Size
	}
	s.cache.mu.Lock()
	defer s.cache.mu.Unlock()
	s.cache.at, s.cache.size, s.cache.parts = s.Deps.now(), total, parts
}

func (s *Service) listAll(ctx context.Context, cr Credentials, region, bucket string) ([]S3Object, error) {
	var all []S3Object
	token := ""
	for {
		objs, next, err := s.Deps.S3.ListObjects(ctx, cr, region, bucket, token)
		if err != nil {
			return nil, err
		}
		all = append(all, objs...)
		if next == "" {
			return all, nil
		}
		token = next
	}
}

// SetCache saves the switch and the limits. Turning on makes the bucket; turning off deletes it and its files.
func (s *Service) SetCache(ctx context.Context, enabled bool, capGB, expireDays int) (CacheView, error) {
	if capGB < 1 || capGB > maxCacheCapGB || expireDays < 1 || expireDays > maxCacheExpireDays {
		return CacheView{}, ErrCacheLimits
	}
	c, set, err := s.cacheTarget(ctx)
	if err != nil {
		return CacheView{}, err
	}
	state := CacheReady
	switch {
	case enabled && !set.Enabled:
		state = CacheMaking
	case !enabled && set.Enabled:
		state = CacheRemoving
	}
	if err := s.beginCache(state); err != nil {
		return CacheView{}, err
	}
	err = func() error {
		defer s.endCache()
		// A change that started goes on when the browser goes away.
		ctx := context.WithoutCancel(ctx)
		next := CacheSettings{Enabled: enabled, Pending: set.Pending, CapGB: capGB, ExpireDays: expireDays}
		if !enabled && !set.Enabled && !set.Pending {
			return s.Store.saveCache(ctx, next)
		}
		cr, err := s.Deps.Creds.Session(ctx, c)
		if err != nil {
			return err
		}
		bucket := BucketName(c.Account, c.Region)
		if !enabled {
			if err := s.removeBucket(ctx, cr, c, bucket, set.Pending); err != nil {
				return err
			}
			next.Pending = false
			return s.Store.saveCache(ctx, next)
		}
		if err := s.makeBucket(ctx, cr, c, bucket, set); err != nil {
			return err
		}
		if err := s.Deps.S3.SetLifecycle(ctx, cr, c.Region, bucket, expireDays); err != nil {
			return err
		}
		next.Pending = false
		return s.Store.saveCache(ctx, next)
	}()
	if errors.Is(err, ErrDenied) {
		err = fmt.Errorf("%w: %w", ErrCacheDenied, err)
	}
	if err != nil {
		return CacheView{}, err
	}
	return s.Cache(ctx)
}

// ours reports whether the bucket exists and crsp may touch it. A bucket without a tag is ours only when crsp made it
// and stopped before the tag (pending).
func ours(tags map[string]string, controllerID string, pending bool) bool {
	return tags[TagController] == controllerID || (pending && len(tags) == 0)
}

func (s *Service) makeBucket(ctx context.Context, cr Credentials, c Connection, bucket string, set CacheSettings) error {
	tags, err := s.Deps.S3.BucketTags(ctx, cr, c.Region, bucket)
	switch {
	case errors.Is(err, ErrNoBucket):
		set.Pending = true
		if err := s.Store.saveCache(ctx, set); err != nil {
			return err
		}
		if err := s.Deps.S3.CreateBucket(ctx, cr, c.Region, bucket); err != nil {
			return err
		}
	case err != nil:
		return err
	case !ours(tags, c.ControllerID, set.Pending):
		return ErrBucketNotOur
	}
	return s.Deps.S3.TagBucket(ctx, cr, c.Region, bucket, map[string]string{TagController: c.ControllerID})
}

func (s *Service) removeBucket(ctx context.Context, cr Credentials, c Connection, bucket string, pending bool) error {
	tags, err := s.Deps.S3.BucketTags(ctx, cr, c.Region, bucket)
	if errors.Is(err, ErrNoBucket) {
		return nil
	}
	if err != nil {
		return err
	}
	if !ours(tags, c.ControllerID, pending) {
		return nil // not crsp's bucket: leave it alone, the switch still goes off
	}
	if err := s.emptyBucket(ctx, cr, c.Region, bucket); err != nil {
		return err
	}
	if err := s.Deps.S3.DeleteBucket(ctx, cr, c.Region, bucket); err != nil && !errors.Is(err, ErrNoBucket) {
		return err
	}
	return nil
}

func (s *Service) deleteKeys(ctx context.Context, cr Credentials, region, bucket string, keys []string) error {
	for len(keys) > 0 {
		n := min(len(keys), 1000)
		if err := s.Deps.S3.DeleteObjects(ctx, cr, region, bucket, keys[:n]); err != nil {
			return err
		}
		keys = keys[n:]
	}
	return nil
}

func (s *Service) emptyBucket(ctx context.Context, cr Credentials, region, bucket string) error {
	objs, err := s.listAll(ctx, cr, region, bucket)
	if err != nil {
		return err
	}
	keys := make([]string, len(objs))
	for i, o := range objs {
		keys[i] = o.Key
	}
	return s.deleteKeys(ctx, cr, region, bucket, keys)
}

// EmptyCache deletes every file of the bucket; the bucket stays.
func (s *Service) EmptyCache(ctx context.Context) (CacheView, error) {
	c, set, err := s.cacheTarget(ctx)
	if err != nil {
		return CacheView{}, err
	}
	if !set.Enabled {
		return CacheView{}, ErrCacheOff
	}
	if err := s.beginCache(CacheEmptying); err != nil {
		return CacheView{}, err
	}
	err = func() error {
		defer s.endCache()
		ctx := context.WithoutCancel(ctx)
		cr, err := s.Deps.Creds.Session(ctx, c)
		if err != nil {
			return err
		}
		bucket := BucketName(c.Account, c.Region)
		tags, err := s.Deps.S3.BucketTags(ctx, cr, c.Region, bucket)
		if err != nil {
			return err
		}
		if !ours(tags, c.ControllerID, false) {
			return ErrBucketNotOur
		}
		return s.emptyBucket(ctx, cr, c.Region, bucket)
	}()
	if errors.Is(err, ErrDenied) {
		err = fmt.Errorf("%w: %w", ErrCacheDenied, err)
	}
	if err != nil {
		return CacheView{}, err
	}
	return s.Cache(ctx)
}

// TrimCache deletes the oldest files while the bucket is over its size limit. The controller runs it with the sweep.
func (s *Service) TrimCache(ctx context.Context) (int, error) {
	c, set, err := s.cacheTarget(ctx)
	if errors.Is(err, ErrNotConnected) || (err == nil && !set.Enabled) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	if err := s.beginCache(CacheReady); err != nil {
		return 0, nil // a change runs now; the next tick trims
	}
	defer s.endCache()
	cr, err := s.Deps.Creds.Session(ctx, c)
	if err != nil {
		return 0, err
	}
	bucket := BucketName(c.Account, c.Region)
	objs, err := s.listAll(ctx, cr, c.Region, bucket)
	if err != nil {
		return 0, err
	}
	var total int64
	for _, o := range objs {
		total += o.Size
	}
	capBytes := int64(set.CapGB) * 1_000_000_000 // decimal, as the page shows sizes
	if total <= capBytes {
		return 0, nil
	}
	sort.Slice(objs, func(i, j int) bool { return objs[i].Modified.Before(objs[j].Modified) })
	var keys []string
	for _, o := range objs {
		if total <= capBytes {
			break
		}
		keys = append(keys, o.Key)
		total -= o.Size
	}
	return len(keys), s.deleteKeys(ctx, cr, c.Region, bucket, keys)
}
