import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:poe_sdk/poe_pay_client.dart';

Map<String, dynamic> _view({String status = 'pending', String? tx}) => {
  'pay_id': 'pay_x',
  'item': 'gold_sword',
  'amount': '10.0000',
  'amount_raw': 100000,
  'currency': 'PAR',
  'status': status,
  'settle': 'l2',
  'payee': 100,
  'pay_url': 'https://pay.poenetwork.io/pay/pay_x',
  'deeplink': 'poe://pay/pay_x',
  if (tx != null) 'tx_hash': tx,
};

void main() {
  test('create / poll / simulate use the documented endpoints', () async {
    final calls = <String>[];
    final client = PoePayClient(
      baseUrl: 'http://127.0.0.1:8090',
      apiKey: 'sk_test',
      httpClient: MockClient((req) async {
        expect(req.headers['authorization'], 'Bearer sk_test');
        calls.add('${req.method} ${req.url}');
        if (req.url.path.endsWith('/v1/app/pay')) {
          final body = jsonDecode(req.body) as Map;
          expect(body['item'], 'gold_sword');
          expect(body['amount'], '10');
          expect(body['user'], '12345-67');
          return http.Response(jsonEncode(_view()), 200);
        }
        if (req.url.path.endsWith('/simulate')) {
          return http.Response(
            jsonEncode(_view(status: 'confirmed', tx: 'sandbox:pay_x')),
            200,
          );
        }
        expect(req.url.queryParameters['wait'], '30s');
        return http.Response(jsonEncode(_view(status: 'confirmed')), 200);
      }),
    );

    final p = await client.create(
      item: 'gold_sword',
      amount: '10',
      user: '12345-67',
    );
    expect(p.payId, 'pay_x');
    expect(p.payUrl, 'https://pay.poenetwork.io/pay/pay_x');

    final got = await client.get('pay_x', wait: '30s');
    expect(got.isConfirmed, isTrue);

    final sim = await client.simulate('pay_x');
    expect(sim.isConfirmed, isTrue);
    expect(sim.txHash, 'sandbox:pay_x');

    expect(calls, [
      'POST http://127.0.0.1:8090/v1/app/pay',
      'GET http://127.0.0.1:8090/v1/app/pay/pay_x?wait=30s',
      'POST http://127.0.0.1:8090/v1/sandbox/pay/pay_x/simulate',
    ]);
  });

  test('maps API errors', () async {
    final client = PoePayClient(
      baseUrl: 'http://127.0.0.1:8090',
      apiKey: 'bad',
      httpClient: MockClient(
        (_) async => http.Response('{"error":"invalid api key"}', 401),
      ),
    );
    expect(
      () => client.get('pay_x'),
      throwsA(
        isA<PoePayException>()
            .having((e) => e.status, 'status', 401)
            .having((e) => e.message, 'message', 'invalid api key'),
      ),
    );
  });
}
