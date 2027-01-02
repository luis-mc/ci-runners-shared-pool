package audit

import (
	"encoding/json"
	"regexp"
	"sort"
	"strings"
)

// WordsInput is what a sentence is built from: the stored row, nothing else.
type WordsInput struct {
	Actor, Action, TargetType, TargetID string
	DetailJSON                          string
	Result                              string
	// MachineName is the machine's current name, looked up when the page is
	// read (owner D197): its last known name once removed, empty when the id was
	// never a machine. Names are never stored in audit rows.
	MachineName string
}

// Sentence turns an audit row into one plain sentence for the audit log page,
// for example "luis-mc set CPU jobs may use to 60% (was 50%)" (owner D173).
// The codes and ids stay in the row's own fields; the sentence never needs
// them. An action without a template (an old row) still gets a sentence.
func Sentence(in WordsInput) string {
	ctx := newWordCtx(in)
	tpl, ok := templateFor(in.Action)
	if !ok {
		tpl = "{who} did " + humanize(strings.ReplaceAll(in.Action, ".", " ")) + "[: {note}]"
	}
	s := render(tpl, ctx)
	if s == "" {
		s = render("{who} did "+humanize(strings.ReplaceAll(in.Action, ".", " ")), ctx)
	}
	s = nameTheMachine(s, in)
	if in.Result == ResultRefused {
		s += " (refused)"
	}
	return s
}

// nameTheMachine puts the machine's name in a sentence about one machine in place
// of the generic "a machine" (owner D197): the current name, else the id. A
// rename keeps its sentence, which already names the new name.
func nameTheMachine(s string, in WordsInput) string {
	if in.TargetType != "machine" || in.TargetID == "" || in.Action == "machine.rename" {
		return s
	}
	name := in.MachineName
	if name == "" {
		name = in.TargetID
	}
	if strings.HasPrefix(s, "A machine") {
		return name + strings.TrimPrefix(s, "A machine")
	}
	return strings.Replace(s, " a machine", " "+name, 1)
}

// HasTemplate says whether action has its own sentence template.
func HasTemplate(action string) bool {
	_, ok := templateFor(action)
	return ok
}

// Actions lists every action that has an exact template, sorted.
func Actions() []string {
	out := make([]string, 0, len(templates))
	for a := range templates {
		out = append(out, a)
	}
	sort.Strings(out)
	return out
}

func templateFor(action string) (string, bool) {
	if t, ok := templates[action]; ok {
		return t, true
	}
	for p, t := range families {
		if strings.HasPrefix(action, p) {
			return t, true
		}
	}
	return "", false
}

type wordCtx struct {
	who, target, note, changes, subject string
}

func newWordCtx(in WordsInput) wordCtx {
	c := wordCtx{who: whoName(in.Actor), target: in.TargetID, note: strings.TrimRight(Summary(in.DetailJSON), ". ")}
	c.subject = subjectName(in)
	c.changes = changesText(in.DetailJSON)
	if c.changes == "" {
		c.changes = c.note
	}
	return c
}

// subjectName is the name of the thing a Doctor fix was about: the name the row stored, else the
// machine's current name or its id. A row of another action leaves it empty.
func subjectName(in WordsInput) string {
	var m map[string]any
	if json.Unmarshal([]byte(in.DetailJSON), &m) == nil {
		if s, ok := m["subject"].(string); ok && s != "" {
			return s
		}
	}
	if in.TargetType != "machine" {
		return ""
	}
	if in.MachineName != "" {
		return in.MachineName
	}
	return in.TargetID
}

func whoName(actor string) string {
	switch actor {
	case "", "system":
		return "crsp"
	case "anonymous":
		return "Someone"
	case "agent":
		return "A machine"
	case "tray":
		return "The tray"
	case "setup":
		return "Setup"
	}
	return actor
}

var optional = regexp.MustCompile(`\[([^\[\]]*)\]`)

func render(tpl string, c wordCtx) string {
	vals := map[string]string{"{who}": c.who, "{target}": c.target, "{note}": c.note, "{changes}": c.changes, "{subject}": c.subject}
	sub := func(s string) (string, bool) {
		ok := true
		for k, v := range vals {
			if strings.Contains(s, k) {
				if v == "" {
					ok = false
				}
				s = strings.ReplaceAll(s, k, v)
			}
		}
		return s, ok
	}
	tpl = optional.ReplaceAllStringFunc(tpl, func(m string) string {
		s, ok := sub(m[1 : len(m)-1])
		if !ok {
			return ""
		}
		return s
	})
	s, _ := sub(tpl)
	return strings.TrimSpace(s)
}

func humanize(s string) string { return strings.ReplaceAll(s, "_", " ") }

// keyLabels name the settings the console shows, in the words of its pages.
// unit is added after the value.
var keyLabels = map[string]struct{ label, unit string }{
	"budget_cpu_pct":             {"CPU jobs may use", "%"},
	"budget_memory_pct":          {"memory jobs may use", "%"},
	"size_slots_from_machine":    {"size job slots from the machine", ""},
	"default_job_slots":          {"job slots per machine", ""},
	"drain_timeout_minutes":      {"drain time limit", " minutes"},
	"order":                      {"queue order", ""},
	"fair_share":                 {"fair share", ""},
	"no_runner_wait_minutes":     {"wait for a runner", " minutes"},
	"backup_time_local":          {"backup time", ""},
	"overflow_label":             {"overflow label", ""},
	"overflow_after_minutes":     {"cloud overflow wait", " minutes"},
	"overflow_targets":           {"overflow targets", ""},
	"auto_update":                {"automatic updates", ""},
	"insights_keep_ci_data":      {"keep CI data", ""},
	"retention_audit_days":       {"keep the audit log for", " days"},
	"retention_logs_days":        {"keep logs for", " days"},
	"retention_job_history_days": {"keep job history for", " days"},
	"backup_keep_days":           {"keep backups for", " days"},
}

var change = regexp.MustCompile(`^(.*) -> (.*)$`)

// changesText phrases details of the form {"key": "old -> new"} as
// "label to new (was old)", joined with "; ". It returns "" for other details.
func changesText(detailJSON string) string {
	var m map[string]any
	if json.Unmarshal([]byte(detailJSON), &m) != nil || len(m) == 0 {
		return ""
	}
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var parts []string
	for _, k := range keys {
		s, ok := m[k].(string)
		if !ok {
			return ""
		}
		g := change.FindStringSubmatch(s)
		if g == nil {
			return ""
		}
		lab, unit := humanize(k), ""
		if l, ok := keyLabels[k]; ok {
			lab, unit = l.label, l.unit
		}
		parts = append(parts, lab+" to "+plainValue(g[2])+unit+" (was "+plainValue(g[1])+unit+")")
	}
	return strings.Join(parts, "; ")
}

func plainValue(v string) string {
	switch v {
	case "true":
		return "on"
	case "false":
		return "off"
	case "":
		return "nothing"
	}
	return v
}

// families are actions built at run time from a prefix.
var families = map[string]string{
	"machine.agent_update.": "{who} reported its update: [{note}]",
	"update.":               "{who} ran an update step: {target}[ ({note})]",
}

// templates hold one sentence per audit action. {who} is the person (or crsp,
// or the machine), {target} the thing's name or id, {note} the stored note and
// {changes} the old and new values. A [part] is dropped when a value in it is
// empty. A test fails when the code emits an action that is missing here.
var templates = map[string]string{
	"doctor.fix_clean_disk":                      "{who} cleaned up[ {subject}] from the Doctor[: {note}]",
	"doctor.fix_reconnect_via_peer":              "{who} reconnected[ {subject}] from the Doctor[: {note}]",
	"doctor.fix_remove_github_runner":            "{who} removed a GitHub runner[ ({subject})] from the Doctor[: {note}]",
	"doctor.fix_remove_runner_leftovers":         "{who} removed runner leftovers[ on {subject}] from the Doctor[: {note}]",
	"doctor.fix_remove_runner_record":            "{who} removed a runner record[ ({subject})] from the Doctor[: {note}]",
	"doctor.fix_restart_agent":                   "{who} restarted the agent[ on {subject}] from the Doctor[: {note}]",
	"doctor.fix_resume_machine":                  "{who} made[ {subject}] take jobs again from the Doctor[: {note}]",
	"doctor.fix_rerun_job":                       "{who} re-ran a job[ ({subject})] from the Doctor[: {note}]",
	"doctor.fix_restart_runner_services":         "{who} started the runner services[ on {subject}] again from the Doctor[: {note}]",
	"doctor.fix_container_dns":                   "{who} made the pool containers[ on {subject}] again with working DNS from the Doctor[: {note}]",
	"doctor.fix_start_engine":                    "{who} started Docker[ on {subject}] from the Doctor[: {note}]",
	"doctor.fix_send_test_webhook":               "{who} sent a test webhook delivery from the Doctor[: {note}]",
	"doctor.leftovers_removed":                   "{who} removed runner leftovers on every machine at once[: {note}]",
	"agent_installer.import":                     "{who} imported an agent installer[: {target}]",
	"app.key_rotation_failed":                    "crsp could not rotate the GitHub App key[: {note}]",
	"app.webhook_failed":                         "crsp could not update the GitHub App webhook[: {note}]",
	"audit.retention":                            "crsp removed old audit rows[: {note}]",
	"auth.bind_started":                          "The tray asked to link an OS user to a sign-in[: {note}]",
	"auth.cli_failed":                            "A command-line sign-in was refused[: {note}]",
	"auth.handoff_failed":                        "A sign-in hand-off was refused[: {note}]",
	"auth.link_failed":                           "A tray sign-in link was refused[: {note}]",
	"auth.link_issued":                           "The tray gave {target} a sign-in link[ ({note})]",
	"auth.owner_claimed":                         "{who} became the owner",
	"auth.session_ended":                         "{who}'s sign-in ended[: {note}]",
	"auth.signin_failed":                         "{who} could not sign in[: {note}]",
	"backup.restore":                             "{who} restored a backup[: {note}]",
	"backup.run":                                 "{who} ran a backup[: {note}]",
	"cache.settings":                             "{who} changed the cache settings[: {changes}]",
	"cache.wipe":                                 "{who} cleared the caches[: {note}]",
	"cache.wipe.done":                            "crsp finished clearing the caches[: {note}]",
	"cache.wipe.failed":                          "crsp could not clear the caches[: {note}]",
	"cache.wipe.start":                           "{who} started clearing the caches[: {note}]",
	"config.apply":                               "{who} applied a configuration file[: {note}]",
	"config.export":                              "{who} exported the configuration",
	"debug.pool.set":                             "{who} changed debug access for the pool[: {changes}]",
	"debug.repo.set":                             "{who} changed debug access for {target}[: {changes}]",
	"debug.session.ended":                        "A debug session ended[: {note}]",
	"debug.session.extended":                     "{who} extended a debug session[: {note}]",
	"debug.session.notice":                       "A debug session needs attention[: {note}]",
	"debug.session.opened":                       "{who} opened a debug session[: {note}]",
	"debug.session.refused":                      "{who} was refused a debug session[: {note}]",
	"dependency.consent":                         "{who} allowed crsp to install a dependency[: {note}]",
	"dependency.restart":                         "{who} restarted a machine after a dependency install[: {note}]",
	"dependency.stop":                            "{who} stopped a dependency install[: {note}]",
	"dependency.store.fetch":                     "A machine fetched a dependency file[: {note}]",
	"dependency.store.import":                    "{who} added a dependency file[: {note}]",
	"dependency.undo":                            "{who} undid a dependency install[: {note}]",
	"fallback.ended":                             "The GitHub-hosted fallback ended[: {note}]",
	"fallback.retargeted":                        "The GitHub-hosted fallback moved to other runners[: {note}]",
	"fallback.started":                           "The GitHub-hosted fallback started[: {note}]",
	"image.layers.set":                           "{who} changed the image layers[: {note}]",
	"insight.unhide":                             "{who} showed a hidden finding again[: {note}]",
	"job.reconciled":                             "crsp corrected the state of a job[: {note}]",
	"join_code.create":                           "{who} made a join code[: {note}]",
	"join_code.revoke":                           "{who} cancelled a join code",
	"join_code.ssh":                              "{who} added a machine over SSH[: {note}]",
	"join_code.ssh_failed":                       "Adding a machine over SSH failed[: {note}]",
	"join_code.ssh_step":                         "Adding a machine over SSH moved on[: {note}]",
	"join_file.create":                           "{who} made a join file[: {note}]",
	"listen_address.set":                         "{who} changed the address crsp listens on[: {changes}]",
	"listener.failed":                            "A runner listener failed to change state[: {note}]",
	"listener.start":                             "crsp started a runner listener[: {note}]",
	"listener.stop":                              "crsp stopped a runner listener[: {note}]",
	"listener.wake":                              "crsp woke a runner listener[: {note}]",
	"listener.would_start":                       "crsp would start a runner listener (trial)[: {note}]",
	"listener.would_stop":                        "crsp would stop a runner listener (trial)[: {note}]",
	"machine.agent_too_old":                      "A machine's agent is too old to join[: {note}]",
	"machine.change.cancel":                      "{who} cancelled a pending machine change[: {note}]",
	"machine.change.wait_longer":                 "{who} waited longer for a machine change[: {note}]",
	"machine.command.failed":                     "A machine could not run a command[: {note}]",
	"machine.pool.autostart":                     "A machine's pool container exited and crsp started it again[: {note}]",
	"machine.compact.done":                       "Docker disk compaction finished[: {note}]",
	"machine.compact.failed":                     "Docker disk compaction failed[: {note}]",
	"machine.compact.release_failed":             "Docker disk compaction could not release the machine[: {note}]",
	"machine.compact.skipped":                    "Docker disk compaction was skipped[: {note}]",
	"machine.compact.start":                      "{who} started Docker disk compaction[: {note}]",
	"machine.drain.no_answer":                    "A machine did not answer while draining[: {note}]",
	"machine.drain.stuck":                        "A machine is waiting on a job to drain[: {note}]",
	"machine.drain.timeout":                      "A machine ran out of time to drain[: {note}]",
	"machine.drained":                            "A machine finished draining",
	"network_scan.set":                           "{who} turned scanning the local network {note}",
	"machine.facts.change":                       "{note}",
	"machine.restart":                            "{note}",
	"machine.heartbeat.skew":                     "A machine's clock is off[: {note}]",
	"machine.host_command":                       "{who} ran a command on a machine[: {note}]",
	"machine.component_update_failed":            "An update of a program on a machine failed[: {note}]",
	"machine.component_updated":                  "{who} updated a program on a machine[: {note}]",
	"machine.import":                             "crsp imported machines[: {note}]",
	"machine.join":                               "A machine joined the pool[: {note}]",
	"machine.key.revoke":                         "{who} revoked a machine's key",
	"machine.recovery.armed":                     "{who} armed machine recovery",
	"machine.recovery.served":                    "A machine received a recovery update[: {note}]",
	"machine.redetect":                           "{who} asked a machine to check itself again",
	"machine.drain.extend":                       "{who} waited longer for a machine to drain[: {note}]",
	"machine.reach":                              "{who} tried to reach a machine again[: {note}]",
	"machine.rejoin":                             "A machine rejoined the pool[: {note}]",
	"machine.remove":                             "{who} removed a machine[: {note}]",
	"machine.remove.runner":                      "{who} removed a runner from a machine[: {note}]",
	"machine.remove.runner_failed":               "A runner could not be removed from a machine[: {note}]",
	"machine.rename":                             "{who} renamed a machine to {note}",
	"machine.resume":                             "{who} resumed a machine",
	"machine.runner_leftovers.item":              "{who} cleaned up a leftover runner file[: {note}]",
	"machine.runner_leftovers.remove":            "{who} cleaned up leftover runners[: {note}]",
	"machine.settings":                           "{who} changed a machine's settings[: {changes}]",
	"machine.this_pc.add":                        "{who} added this PC to the pool",
	"machine.this_pc.out":                        "{who} took this PC out of the pool",
	"machine.this_pc.out_failed":                 "Taking this PC out of the pool failed[: {note}]",
	"machine.drain":                              "{who} started draining a machine[: {note}]",
	"machine.pause":                              "{who} paused a machine[: {note}]",
	"machine.stop":                               "{who} stopped a machine[: {note}]",
	"metrics.changed":                            "{who} changed the metrics settings[: {changes}]",
	"metrics.token_made":                         "{who} made a metrics token",
	"notification.channel.create":                "{who} added a notification channel[: {note}]",
	"notification.channel.delete":                "{who} removed a notification channel[: {note}]",
	"notification.channel.test":                  "{who} sent a test notification[: {note}]",
	"notification.channel.update":                "{who} changed a notification channel[: {changes}]",
	"notification.thresholds.update":             "{who} changed the notification limits[: {changes}]",
	"org_pool.off":                               "{who} turned off the organisation pool[: {note}]",
	"org_pool.on":                                "{who} turned on the organisation pool[: {note}]",
	"org_pool.sync_failed":                       "The organisation pool could not sync[: {note}]",
	"plan.stop":                                  "{who} stopped a plan[: {note}]",
	"policy.changed":                             "{who} changed a policy[: {changes}]",
	"pool.adopted":                               "crsp took over an existing pool[: {note}]",
	"pool.label_added":                           "crsp added a pool label[: {note}]",
	"pool.label_removed":                         "crsp removed a pool label[: {note}]",
	"pool.name_stored":                           "crsp saved the pool name[: {note}]",
	"pool.named":                                 "{who} named the pool[: {note}]",
	"pool.off":                                   "{who} turned the pool off[: {note}]",
	"pool.on":                                    "{who} turned the pool on[: {note}]",
	"pool.registrations_failed":                  "crsp could not update pool registrations[: {note}]",
	"pool.rename_failed":                         "Renaming the pool failed[: {note}]",
	"pool.rename_started":                        "{who} started renaming the pool[: {note}]",
	"pool.rename_stop_asked":                     "crsp asked runners to stop for the pool rename",
	"pool.rename_stopped":                        "Runners stopped for the pool rename",
	"pool.renamed":                               "The pool was renamed[: {note}]",
	"pool.scale_set_renamed":                     "crsp renamed a runner group on GitHub[: {note}]",
	"pool.slot_conflict":                         "Two runners wanted the same slot[: {note}]",
	"pool.variables_written":                     "crsp wrote the pool variables on GitHub[: {note}]",
	"public.stop_failed":                         "crsp could not stop a runner for a public repository[: {note}]",
	"public_repositories.off":                    "{who} stopped allowing public repositories",
	"public_repositories.on":                     "{who} allowed public repositories",
	"registry.budgets.update":                    "{who} changed the image store budgets[: {changes}]",
	"registry.cleanup":                           "The image store was cleaned[: {note}]",
	"registry.image.delete":                      "{who} deleted an image[: {note}]",
	"registry.mirror.update":                     "{who} changed the registry mirror[: {changes}]",
	"registry.read_only":                         "The image store went read-only[: {note}]",
	"registry.settings.update":                   "{who} changed the image store settings[: {changes}]",
	"repo.on":                                    "{who} turned on {target}",
	"repo.off":                                   "{who} turned off {target}",
	"repository.layer_added":                     "{who} added an image layer to {target}[: {note}]",
	"repository.layers_mode":                     "{who} changed how {target} builds image layers[: {note}]",
	"repository.windows_vm.set":                  "{who} changed Windows VM jobs for {target}",
	"repository.publicized":                      "{target} became public[: {note}]",
	"repository.runs_on_change":                  "{who} chose how the runs-on change reaches {target}[: {note}]",
	"repository.runs_rerun":                      "crsp re-ran runs in {target}[: {note}]",
	"repository.variable_fixed":                  "crsp fixed a variable in {target}[: {note}]",
	"run.cancel":                                 "{who} cancelled a run in {target}[: {note}]",
	"run.rerun":                                  "{who} re-ran the failed jobs of {target}[: {note}]",
	"runner.add":                                 "{who} added a runner[: {note}]",
	"runner.add_failed":                          "crsp could not add a runner[: {note}]",
	"runner.rule_waiting":                        "crsp makes no runner for a waiting job[: {note}]",
	"runner.clean":                               "crsp cleaned a runner[: {note}]",
	"runner.clear_cache":                         "{who} cleared a runner's cache",
	"runner.clean_now":                           "{who} asked a runner to clean up now",
	"runner.clean_step":                          "crsp took a step to clean up a runner[: {note}]",
	"runner.heal_failed":                         "crsp could not make a runner that stayed unclean again[: {note}]",
	"runner.heal_recreated":                      "crsp made a runner that stayed unclean again[: {note}]",
	"runner.heal_removed":                        "crsp removed a runner that stayed unclean, to make it again[: {note}]",
	"runner.creating_settled":                    "A runner finished being created[: {note}]",
	"runner.delete_offline":                      "crsp deleted an offline runner[: {note}]",
	"runner.draining":                            "{who} set a runner to finish its job and stop[: {note}]",
	"runner.paused":                              "{who} paused a runner[: {note}]",
	"runner.resumed":                             "{who} resumed a runner[: {note}]",
	"runner.jit_delete_failed":                   "crsp could not delete a one-job runner[: {note}]",
	"runner.job_done":                            "A runner finished its job[: {note}]",
	"runner.auto_removed":                        "crsp removed the record of a one-job runner that was finished[: {note}]",
	"runner.keep_dependencies":                   "{who} chose to keep a runner's dependencies",
	"runner.label_added":                         "crsp added a runner label[: {note}]",
	"runner.label_removed":                       "crsp removed a runner label[: {note}]",
	"runner.old_service_stopped":                 "crsp stopped an old runner service[: {note}]",
	"runner.pool_add":                            "crsp added a runner to the pool[: {note}]",
	"runner.pool_migrated":                       "crsp moved a runner to the pool[: {note}]",
	"runner.pool_registration_removed":           "crsp removed a pool registration[: {note}]",
	"runner.pool_remove":                         "crsp removed a runner from the pool[: {note}]",
	"runner.pool_remove_failed":                  "crsp could not remove a runner from the pool[: {note}]",
	"runner.remove":                              "crsp removed a runner[: {note}]",
	"runner.remove_stop_asked":                   "a removal was asked to stop after its current step[: {note}]",
	"runner.removal_settled":                     "crsp ended a removal that nothing worked on[: {note}]",
	"runner.remove_step":                         "crsp took a step to remove a runner[: {note}]",
	"runner.pool_sync_failed":                    "crsp could not sync the runner pool[: {note}]",
	"runner.state_set_aside":                     "crsp set aside damaged files of a runner and started it clean[: {note}]",
	"runner.record_without_registration_removed": "crsp removed a runner record that had no registration[: {note}]",
	"runner.remove_left_busy":                    "A runner was left because it was busy[: {note}]",
	"runner.remove_machine":                      "crsp removed a runner from a machine[: {note}]",
	"runner.remove_machine_failed":               "crsp could not remove a runner from a machine[: {note}]",
	"runner.replaced":                            "crsp replaced a runner[: {note}]",
	"runner.reregister_failed":                   "crsp could not register a runner again[: {note}]",
	"runner.reregistered":                        "crsp registered a runner again[: {note}]",
	"runner.reregister_asked":                    "An owner asked crsp to register a runner again[: {note}]",
	"runner.reregister_held":                     "crsp did not register a runner again yet[: {note}]",
	"runner.stale_registration_removed":          "crsp removed a GitHub registration that no runner of its own uses[: {note}]",
	"runner.started":                             "A runner started[: {note}]",
	"runner.stray_registration_removed":          "crsp removed a stray runner registration[: {note}]",
	"runner.sweep_left_busy":                     "The cleanup left a busy runner alone[: {note}]",
	"runner.unclean":                             "A runner was left unclean[: {note}]",
	"runner.update":                              "{who} updated a runner[: {note}]",
	"runner.update.failed":                       "A runner update failed[: {note}]",
	"runner_service.restarted":                   "A machine restarted a runner service[: {note}]",
	"runner_service.start_failed":                "A machine could not start a runner service[: {note}]",
	"runners.removed":                            "crsp removed runners[: {note}]",
	"secret.rotate":                              "{who} rotated a secret[: {note}]",
	"settings.pool.update":                       "{who} set {changes}",
	"settings.queue.update":                      "{who} set {changes}",
	"settings.session_wait.update":               "{who} set {changes}",
	"settings.sign_in.update":                    "{who} changed sign-in[: {changes}]",
	"settings.update":                            "{who} set {changes}",
	"setup.app_created":                          "{who} created the GitHub App[: {target}]",
	"setup.app_failed":                           "Creating the GitHub App failed[: {note}]",
	"setup.app_incomplete":                       "GitHub made the App but crsp could not save it[: {note}]",
	"setup.app_reuse_failed":                     "Reusing the GitHub App failed[: {note}]",
	"setup.app_reused":                           "{who} reused the GitHub App[: {target}]",
	"setup.code_refused":                         "Setup refused a wrong or old code",
	"setup.local_opened":                         "Setup was opened on the controller's own PC",
	"timer.job.extend":                           "{who} gave a job more time[: {note}]",
	"timer.job.grace":                            "A job passed its time limit and got a grace period[: {note}]",
	"timer.job.grace_cleared":                    "A job's grace period was cleared[: {note}]",
	"timer.job.stop":                             "crsp stopped a job that ran too long[: {note}]",
	"timer.job.stop_failed":                      "crsp could not stop a job that ran too long[: {note}]",
	"timer.job.stop_now":                         "{who} stopped a job now[: {note}]",
	"timer.job.would_stop":                       "crsp would stop a job that ran too long (trial)[: {note}]",
	"timer.queued.alert":                         "A job has waited a long time in the queue[: {note}]",
	"timer.run.cancel":                           "crsp cancelled a run that ran too long[: {note}]",
	"timer.run.cancel_failed":                    "crsp could not cancel a run that ran too long[: {note}]",
	"timer.run.cancel_now":                       "{who} cancelled a run now[: {note}]",
	"timer.run.extend":                           "{who} gave a run more time[: {note}]",
	"timer.run.grace":                            "A run passed its time limit and got a grace period[: {note}]",
	"timer.run.grace_cleared":                    "A run's grace period was cleared[: {note}]",
	"timer.run.would_cancel":                     "crsp would cancel a run that ran too long (trial)[: {note}]",
	"timer.startup.expired":                      "A job did not start in time[: {note}]",
	"trial.shadow":                               "crsp ran a trial check[: {note}]",
	"update.install":                             "{who} installed an update[: {changes}]",
	"user.add":                                   "{who} added {target}[: {note}]",
	"user.remove":                                "{who} removed {target}[: {note}]",
	"user.role":                                  "{who} changed the role of {target}[: {note}]",
	"variable.deleted":                           "crsp deleted a variable[: {note}]",
	"variable.migrated":                          "crsp moved a variable[: {note}]",
	"variable.restored":                          "crsp restored a variable[: {note}]",
	"variable.written":                           "crsp wrote a variable[: {note}]",
}
