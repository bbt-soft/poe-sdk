import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:poe_sdk/poe_pay_client.dart';

void main() => runApp(const PoePayExampleApp());

class PoePayExampleApp extends StatelessWidget {
  const PoePayExampleApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'PoE Pay example',
        theme: ThemeData.dark(useMaterial3: true),
        home: const PayDemoPage(),
      );
}

class PayDemoPage extends StatefulWidget {
  const PayDemoPage({super.key});

  @override
  State<PayDemoPage> createState() => _PayDemoPageState();
}

class _PayDemoPageState extends State<PayDemoPage> {
  final _base = TextEditingController(text: 'http://127.0.0.1:8090');
  final _key = TextEditingController(text: 'sk_test');
  final _item = TextEditingController(text: 'gold_sword');
  final _amount = TextEditingController(text: '10');
  final _user = TextEditingController(text: '12345-67');

  PayRequest? _payment;
  String? _message;
  bool _busy = false;

  PoePayClient get _client =>
      PoePayClient(baseUrl: _base.text.trim(), apiKey: _key.text.trim());

  Future<void> _run(Future<PayRequest> Function() action) async {
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final p = await action();
      if (!mounted) return;
      setState(() => _payment = p);
    } catch (e) {
      if (!mounted) return;
      setState(() => _message = '$e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  void dispose() {
    for (final c in [_base, _key, _item, _amount, _user]) {
      c.dispose();
    }
    super.dispose();
  }

  Widget _field(TextEditingController c, String label) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: TextField(
          controller: c,
          decoration: InputDecoration(
              labelText: label, border: const OutlineInputBorder()),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final p = _payment;
    return Scaffold(
      appBar: AppBar(title: const Text('PoE Pay (sandbox)')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _field(_base, 'App API base URL'),
          _field(_key, 'Sandbox API key'),
          _field(_item, 'Item'),
          _field(_amount, 'Amount (PAR)'),
          _field(_user, 'User account'),
          FilledButton(
            onPressed: _busy
                ? null
                : () => _run(() => _client.create(
                      item: _item.text.trim(),
                      amount: _amount.text.trim(),
                      user: _user.text.trim(),
                    )),
            child: const Text('Create payment'),
          ),
          const SizedBox(height: 16),
          if (p != null) ...[
            Text('pay_id: ${p.payId}'),
            Text('status: ${p.status}'),
            Text('amount: ${p.amount} ${p.currency}'),
            if (p.payUrl.isNotEmpty)
              SelectableText('pay_url: ${p.payUrl}'),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              children: [
                OutlinedButton(
                  onPressed: _busy
                      ? null
                      : () async {
                          final uri = Uri.tryParse(p.payUrl);
                          if (uri != null) {
                            await launchUrl(uri,
                                mode: LaunchMode.externalApplication);
                          }
                        },
                  child: const Text('Open pay_url'),
                ),
                OutlinedButton(
                  onPressed: _busy
                      ? null
                      : () => _run(() => _client.get(p.payId, wait: '30s')),
                  child: const Text('Poll status'),
                ),
                FilledButton.tonal(
                  onPressed: _busy
                      ? null
                      : () => _run(() => _client.simulate(p.payId)),
                  child: const Text('Simulate payment (sandbox)'),
                ),
              ],
            ),
          ],
          if (_message != null) ...[
            const SizedBox(height: 12),
            Text(_message!, style: const TextStyle(color: Colors.red)),
          ],
          const SizedBox(height: 16),
          const Text(
            'Sandbox only: this key is embedded in the example. In production '
            'create payments on your game server and keep the API key private.',
            style: TextStyle(fontSize: 12, color: Colors.grey),
          ),
        ],
      ),
    );
  }
}
