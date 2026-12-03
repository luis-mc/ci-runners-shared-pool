package poollayers

// BrowserPackages are the Ubuntu 24.04 packages the Playwright browsers load,
// as Playwright's own dependency list for ubuntu24.04 names them (chromium
// first, then firefox and webkit, then the fonts and tools), each name once.
// add-layer.sh fetches the ones the image lacks, with what they depend on, and
// unpacks them into the pool's /deps (CRSP522). This is the one list: the
// controller sends it with the add step.
var BrowserPackages = []string{
	// chromium
	"libasound2t64", "libatk-bridge2.0-0t64", "libatk1.0-0t64", "libatspi2.0-0t64", "libcairo2", "libcups2t64",
	"libdbus-1-3", "libdrm2", "libgbm1", "libglib2.0-0t64", "libnspr4", "libnss3", "libpango-1.0-0", "libx11-6",
	"libxcb1", "libxcomposite1", "libxdamage1", "libxext6", "libxfixes3", "libxkbcommon0", "libxrandr2",
	// firefox
	"libcairo-gobject2", "libfontconfig1", "libfreetype6", "libgdk-pixbuf-2.0-0", "libgtk-3-0t64",
	"libpangocairo-1.0-0", "libx11-xcb1", "libxcb-shm0", "libxcursor1", "libxi6", "libxrender1",
	// webkit
	"gstreamer1.0-libav", "gstreamer1.0-plugins-bad", "gstreamer1.0-plugins-base", "gstreamer1.0-plugins-good",
	"libicu74", "libatomic1", "libenchant-2-2", "libepoxy0", "libevent-2.1-7t64", "libflite1", "libgles2",
	"libgstreamer-gl1.0-0", "libgstreamer-plugins-bad1.0-0", "libgstreamer-plugins-base1.0-0", "libgstreamer1.0-0",
	"libharfbuzz-icu0", "libharfbuzz0b", "libhyphen0", "libjpeg-turbo8", "liblcms2-2", "libmanette-0.2-0",
	"libopus0", "libpng16-16t64", "libsecret-1-0", "libvpx9", "libwayland-client0", "libwayland-egl1",
	"libwayland-server0", "libwebp7", "libwebpdemux2", "libwoff1", "libxml2", "libxslt1.1", "libx264-164", "libavif16",
	// fonts and tools
	"xvfb", "fonts-noto-color-emoji", "fonts-unifont", "xfonts-cyrillic", "xfonts-scalable", "fonts-liberation",
	"fonts-ipafont-gothic", "fonts-wqy-zenhei", "fonts-tlwg-loma-otf", "fonts-freefont-ttf",
}
