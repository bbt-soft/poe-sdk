English | [简体中文](README.zh-CN.md)

# Flutter Example

- Uses the official Flutter/Dart client SDK package [`../../sdk/client/flutter/`](../../sdk/client/flutter/) (package `poe_sdk`; `PoePayClient` supports create / get / finalize / simulate).
- `lib/main.dart`: minimal UI (create payment, open `pay_url`, poll, simulate sandbox payment).

## Run SDK Tests

```bash
cd sdk/client/flutter
flutter pub get
flutter test
```

## Run Demo

This directory contains Dart sources only, with no platform runner. Generate runners with Flutter:

```bash
cd app-examples/flutter
flutter create --platforms=android,ios .
flutter run
```

> `flutter create .` will not overwrite the existing `lib/`; if prompted to overwrite `pubspec.yaml`, keep this directory's version.

Start the local mock sandbox first (see [`../README.md`](../README.md) "Local Mock Sandbox": `node sandbox/server.mjs`).

Default configuration:

- Base URL: `http://127.0.0.1:8090`
- API key: `sk_test`
- Android emulator: use `http://10.0.2.2:8090` to reach the host

## Production Notes

Keep the merchant API key on your game server; clients should only receive `pay_id`/`pay_url` from your backend.
This example places the key in the UI for sandbox integration only.
