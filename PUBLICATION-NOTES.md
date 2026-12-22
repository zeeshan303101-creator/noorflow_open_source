# Public release preparation (not production-ready)

This copy is only the mobile app. The separate admin web project, original signing key, production Firebase config, admin contact details, and administrator UI are excluded. The original private repository and live database were not modified.

The public client defaults to local mode. Configure a separate development Firebase project with `.env.example` if needed. Do **not** deploy the existing rule set to a live project or connect real user data: the stricter candidate read rules protect users and direct messages, but the existing all-user/all-chat queries still need migration to a separate public leaderboard projection and scoped chat queries. Cloud features are not yet verified.

For an Android build, supply a newly generated debug signing key and your own Firebase configuration when required. Never commit release signing material.

Before public release, verify app startup and native features, test Firestore rules in an emulator, remove any remaining private service links and IDs, confirm project licensing and third-party asset permissions, then publish to a new repository.

Dependency installation was attempted with lifecycle scripts disabled, but package downloads reported invalid tarballs. Build and runtime verification remain incomplete. The Firestore candidate rules and existing client cloud queries are not compatible until migration; never deploy them as-is.
