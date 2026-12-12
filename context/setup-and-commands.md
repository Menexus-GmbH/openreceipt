# Setup and commands

Run each line from the repository root in a POSIX shell. Parentheses keep directory changes local. There is no root npm package, app startup command, hosted service, checked-in CI workflow or deployment script. The tests exercise the libraries locally with fake mirror responses.

## TypeScript

`ts/package.json` declares Node ≥18. Use a runtime with global WebCrypto, fetch, atob and text encoders. Check global crypto availability if hashing fails on an older Node installation. npm installs the locked dev tools from `ts/package-lock.json`.

```sh
(cd ts && npm ci --ignore-scripts && npm test)
```

This is the local gate. Installation skips the prepare hook. The test script runs `tsc && node --test dist/test/` inside the package. For a build alone after installation use the following command.

```sh
(cd ts && npm run build)
```

The compiler emits JS and declarations for source and tests. The npm entry targets the compiled index module. TypeScript and Node typings support compilation. The IPLD CAR and DAG-CBOR libraries and multiformats check archives in tests. No npm runtime dependencies are declared.

## Dart

The package declares SDK ≥3.8.0 and <4.0.0. Use ≥3.13.0 and <4.0.0 for the current lockfile. The only direct runtime package is crypto. Development uses test and lints.

```sh
(cd dart/openreceipt && dart pub get && dart test && dart analyze)
```

Run from the package directory as shown because fixture paths depend on it. There is no separate Dart build gate. Review any lockfile changes before including them.

## Configuration and release

No environment variables or credentials are required by either test suite. The root example uses `PINATA_JWT` for a caller-supplied Pinata credential. Neither library reads it automatically. See [storage](features/storage.md) and [verification](features/verification.md) for injected configuration.

npm prepare compiles, prepublishOnly runs tests and prepack copies the root spec into the package. The files list selects compiled source, spec, README and license. npm access is configured as public. Dart declares `publish_to: none`. Publishing is a separate release action. External automation is unverified.
