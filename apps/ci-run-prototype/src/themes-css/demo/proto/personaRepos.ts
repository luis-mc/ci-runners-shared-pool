// LOOK418 (LOOK414 round 2, F14 to F16): the five repositories of the fresh-user persona, listed beside the others and off the pool.
// Plain data, no imports, so `build.ts` can list them. Each says what its workflows ask for (systems and sizes), how many runs-on
// lines name GitHub's runners (the pull request of Turn on changes them), which secrets its workflows read (they stay in GitHub, D799),
// and the plain facts crsp shows on the Review: Xcode on the Mac, the Android SDK, KVM, iOS signing.

export interface PersonaRepo {
  full: string;
  visibility: 'public' | 'private';
  /** What the five are, for the report and the walk. */
  kind: string;
  /** The jobs the workflows ask for, by system and size (the runner model's Needs). */
  needs: {
    linux?: Partial<Record<'small' | 'medium' | 'large', number>>;
    windows?: Partial<Record<'small' | 'medium' | 'large', number>>;
    macos?: Partial<Record<'small' | 'medium' | 'large', number>>;
  };
  /** Runs-on lines in the workflow files that name GitHub's runners: the pull request of Turn on changes them to crsp's labels. */
  runsOnLines: number;
  /** The GitHub secrets the workflows read. Empty: the repository has none, and Review says nothing about secrets for it. */
  secrets: string[];
  /** The plain facts the Review and the Jobs tab say for this repository (not job counts). */
  facts: string[];
  /** The layers of the image beyond the base, detected from the repository (name, adds, why). */
  layers: { name: string; adds: string; why: string }[];
  /** The jobs of the workflow files, for the needs table: workflow file, job, line, system, size, labels. */
  jobs: {
    workflow: string;
    job: string;
    line: number;
    os: 'linux' | 'windows' | 'macos';
    size: 'small' | 'medium' | 'large';
    labels?: string[];
  }[];
}

export const PERSONA_REPOS: readonly PersonaRepo[] = [
  {
    full: 'luis-mc/linux-ci',
    visibility: 'public',
    kind: 'Linux only, public',
    needs: { linux: { medium: 6 } },
    runsOnLines: 2,
    secrets: [],
    facts: [],
    layers: [{ name: 'Go 1.24', adds: 'go toolchain', why: 'go.mod' }],
    jobs: [
      {
        workflow: '.github/workflows/ci.yml',
        job: 'test',
        line: 12,
        os: 'linux',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/ci.yml',
        job: 'lint',
        line: 31,
        os: 'linux',
        size: 'medium',
      },
    ],
  },
  {
    full: 'luis-mc/web-vercel',
    visibility: 'private',
    kind: 'Web app on Vercel',
    needs: { linux: { medium: 3 } },
    runsOnLines: 3,
    // Vercel builds and deploys from its own GitHub integration: no workflow reads a secret, so the Review has no secrets line.
    secrets: [],
    facts: [
      'Vercel deploys this repository from its own GitHub integration. No workflow of it deploys.',
    ],
    layers: [{ name: 'Node 24', adds: 'node, npm, corepack', why: '.nvmrc' }],
    jobs: [
      {
        workflow: '.github/workflows/ci.yml',
        job: 'typecheck',
        line: 9,
        os: 'linux',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/ci.yml',
        job: 'unit tests',
        line: 22,
        os: 'linux',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/e2e.yml',
        job: 'browser tests',
        line: 10,
        os: 'linux',
        size: 'medium',
      },
    ],
  },
  {
    full: 'luis-mc/desktop-installers',
    visibility: 'private',
    kind: 'Desktop installers for Windows, macOS and Linux',
    needs: { linux: { medium: 2 }, windows: { medium: 2 }, macos: { medium: 2 } },
    runsOnLines: 3,
    secrets: [
      'WINDOWS_SIGNING_CERT',
      'WINDOWS_SIGNING_PASSWORD',
      'APPLE_NOTARY_PASSWORD',
    ],
    // N5: the words match the runner kind (Windows and macOS jobs run on a runner crsp sets up): no claim of a fresh VM.
    facts: [
      'Windows signing: the certificate is a GitHub secret. The job gets it when it starts; it is gone when the job ends.',
      'macOS installer: built on a Mac with Xcode 16, signed and notarized with GitHub secrets.',
    ],
    layers: [
      { name: 'Node 24', adds: 'node, npm, corepack', why: '.nvmrc' },
      {
        name: 'Xcode 16',
        adds: 'xcodebuild, notarytool (macOS image)',
        why: 'the macOS job runs xcodebuild',
      },
    ],
    jobs: [
      {
        workflow: '.github/workflows/release.yml',
        job: 'build linux',
        line: 14,
        os: 'linux',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/release.yml',
        job: 'build windows',
        line: 30,
        os: 'windows',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/release.yml',
        job: 'Sign installer',
        line: 52,
        os: 'windows',
        size: 'small',
      },
      {
        workflow: '.github/workflows/release.yml',
        job: 'build macos',
        line: 71,
        os: 'macos',
        size: 'medium',
      },
    ],
  },
  {
    full: 'luis-mc/build-server',
    visibility: 'private',
    kind: 'Build server',
    needs: { linux: { medium: 3, large: 2 } },
    runsOnLines: 2,
    secrets: ['DEPLOY_SSH_KEY'],
    facts: [],
    layers: [
      { name: 'Docker CLI', adds: 'docker, compose', why: 'Dockerfile' },
      { name: 'Go 1.24', adds: 'go toolchain', why: 'go.mod' },
    ],
    jobs: [
      {
        workflow: '.github/workflows/build.yml',
        job: 'compile',
        line: 11,
        os: 'linux',
        size: 'large',
      },
      {
        workflow: '.github/workflows/build.yml',
        job: 'image',
        line: 40,
        os: 'linux',
        size: 'large',
      },
      {
        workflow: '.github/workflows/build.yml',
        job: 'tests',
        line: 58,
        os: 'linux',
        size: 'medium',
      },
    ],
  },
  {
    full: 'luis-mc/mobile-apps',
    visibility: 'private',
    kind: 'iOS and Android apps',
    needs: { linux: { medium: 4 }, macos: { medium: 3 } },
    runsOnLines: 2,
    secrets: [
      'IOS_CERTIFICATE',
      'IOS_PROVISIONING_PROFILE',
      'KEYCHAIN_PASSWORD',
      'ANDROID_KEYSTORE',
    ],
    facts: [
      'iOS: needs a Mac with Xcode 16. The certificate and the provisioning profile are GitHub secrets, kept in a temporary keychain that goes with the job.',
      'Android: the Android SDK 35 layer is added to the image. The emulator needs a machine with KVM (/dev/kvm); a Proxmox container has none unless you turn it on.',
    ],
    layers: [
      {
        name: 'Xcode 16',
        adds: 'xcodebuild, simulators (macOS image)',
        why: 'MyApp.xcodeproj',
      },
      {
        name: 'Android SDK 35',
        adds: 'sdkmanager, build-tools 35, platform 35',
        why: 'build.gradle',
      },
      { name: 'Java 17', adds: 'temurin-17', why: 'build.gradle' },
    ],
    jobs: [
      {
        workflow: '.github/workflows/ios.yml',
        job: 'build ios',
        line: 12,
        os: 'macos',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/ios.yml',
        job: 'sign and upload ios',
        line: 33,
        os: 'macos',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/android.yml',
        job: 'build android',
        line: 10,
        os: 'linux',
        size: 'medium',
      },
      {
        workflow: '.github/workflows/android.yml',
        job: 'android emulator tests',
        line: 27,
        os: 'linux',
        size: 'medium',
        labels: ['kvm'],
      },
    ],
  },
];

export const PERSONA_FULL: readonly string[] = PERSONA_REPOS.map((r) => r.full);
export const personaOf = (full: string): PersonaRepo | undefined =>
  PERSONA_REPOS.find((r) => r.full === full);

/** The repositories that were never on the pool: public ones (LOOK408) and the persona's five. They turn on only through Turn on. */
export const NEVER_ON: readonly string[] = [
  'luis-mc/aboutme',
  'luis-mc/wc26-sticker-tracker',
  ...PERSONA_FULL,
];

/** Runs-on lines the pull request of Turn on changes, for the repositories that were never on the pool (the others are switched already). */
export const RUNS_ON_LINES: Readonly<Record<string, number>> = {
  'luis-mc/aboutme': 2,
  'luis-mc/wc26-sticker-tracker': 1,
  ...Object.fromEntries(PERSONA_REPOS.map((r) => [r.full, r.runsOnLines])),
};

/** The secrets the workflows read, by repository (Review says where they stay). */
export const SECRETS: Readonly<Record<string, readonly string[]>> = {
  'luis-mc/aboutme': [],
  'luis-mc/wc26-sticker-tracker': [],
  ...Object.fromEntries(PERSONA_REPOS.map((r) => [r.full, r.secrets])),
};
