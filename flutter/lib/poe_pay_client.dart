import 'dart:convert';

import 'package:http/http.dart' as http;

/// One payment request as returned by poe-app-api.
class PayRequest {
  final String payId;
  final String status;
  final String item;
  final String amount;
  final int amountRaw;
  final String currency;
  final String payUrl;
  final String deeplink;
  final int? payee;
  final String settle;
  final String? txHash;

  const PayRequest({
    required this.payId,
    required this.status,
    required this.item,
    required this.amount,
    required this.amountRaw,
    required this.currency,
    required this.payUrl,
    required this.deeplink,
    required this.payee,
    required this.settle,
    this.txHash,
  });

  factory PayRequest.fromJson(Map<String, dynamic> j) => PayRequest(
        payId: (j['pay_id'] as String?) ?? '',
        status: (j['status'] as String?) ?? '',
        item: (j['item'] as String?) ?? '',
        amount: (j['amount'] as String?) ?? '',
        amountRaw: (j['amount_raw'] as num?)?.toInt() ?? 0,
        currency: (j['currency'] as String?) ?? 'PAR',
        payUrl: (j['pay_url'] as String?) ?? '',
        deeplink: (j['deeplink'] as String?) ?? '',
        payee: (j['payee'] as num?)?.toInt(),
        settle: (j['settle'] as String?) ?? 'l1',
        txHash: j['tx_hash'] as String?,
      );

  bool get isIncluded => status == 'included';
  bool get isConfirmed => status == 'confirmed' || status == 'finalized';
  bool get isFinalized => status == 'finalized';
  bool get isTerminal => status == 'confirmed' || status == 'finalized' || status == 'expired' || status == 'failed';
}

class PoePayException implements Exception {
  final int status;
  final String message;
  PoePayException(this.status, this.message);
  @override
  String toString() => 'PoePayException($status): $message';
}

/// Thin client for the merchant API. In production, run this on your game
/// server (never ship the merchant API key in a client build).
class PoePayClient {
  final String baseUrl;
  final String apiKey;
  final http.Client _http;

  PoePayClient({
    required this.baseUrl,
    required this.apiKey,
    http.Client? httpClient,
  }) : _http = httpClient ?? http.Client();

  Uri _uri(String path, [Map<String, String>? query]) {
    final base = Uri.parse(baseUrl.endsWith('/') ? baseUrl : '$baseUrl/');
    final u = base.resolve(path.startsWith('/') ? path.substring(1) : path);
    return query == null || query.isEmpty
        ? u
        : u.replace(queryParameters: {...u.queryParameters, ...query});
  }

  Map<String, String> get _headers => {
        'authorization': 'Bearer $apiKey',
        'content-type': 'application/json',
        'accept': 'application/json',
      };

  Future<PayRequest> create({
    required String item,
    required String amount,
    String? user,
    String? callbackUrl,
    Map<String, dynamic>? metadata,
  }) async {
    final r = await _http.post(
      _uri('/v1/app/pay'),
      headers: _headers,
      body: jsonEncode({
        'item': item,
        'amount': amount,
        if (user != null && user.isNotEmpty) 'user': user,
        if (callbackUrl != null && callbackUrl.isNotEmpty)
          'callback_url': callbackUrl,
        if (metadata != null) 'metadata': metadata,
      }),
    );
    return _decode(r);
  }

  /// Polls the payment. `wait` is sent as e.g. "30s" (server caps at 60s).
  Future<PayRequest> get(String payId, {String? wait}) async {
    final r = await _http.get(
      _uri('/v1/app/pay/$payId', wait == null ? null : {'wait': wait}),
      headers: _headers,
    );
    return _decode(r);
  }

  /// Sandbox only: mark the payment confirmed without touching the chain.
  Future<PayRequest> simulate(String payId) async {
    final r = await _http.post(
      _uri('/v1/sandbox/pay/$payId/simulate'),
      headers: _headers,
    );
    return _decode(r);
  }

  /// Merchant/API settlement policy: confirmed -> finalized (not BFT finality).
  Future<PayRequest> finalize(String payId) async {
    final r = await _http.post(
      _uri('/v1/app/pay/$payId/finalize'),
      headers: _headers,
    );
    return _decode(r);
  }

  PayRequest _decode(http.Response r) {
    dynamic decoded;
    if (r.body.isNotEmpty) {
      try {
        decoded = jsonDecode(r.body);
      } catch (_) {
        decoded = null;
      }
    }
    if (r.statusCode != 200) {
      final msg = (decoded is Map && decoded['error'] != null)
          ? decoded['error'].toString()
          : 'HTTP ${r.statusCode}';
      throw PoePayException(r.statusCode, msg);
    }
    if (decoded is! Map) {
      throw PoePayException(0, 'invalid JSON response');
    }
    return PayRequest.fromJson(decoded.cast<String, dynamic>());
  }
}
