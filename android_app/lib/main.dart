import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:intl/intl.dart';

const _url = String.fromEnvironment('SUPABASE_URL');
const _key = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
const _gold = Color(0xFFE5BD65);
const _bg = Color(0xFF080D16);
const _panel = Color(0xFF131C2B);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (_url.isNotEmpty && _key.isNotEmpty) {
    await Supabase.initialize(url: _url, anonKey: _key);
  }
  runApp(const WaqasSmmApp());
}

class WaqasSmmApp extends StatelessWidget {
  const WaqasSmmApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'WAQAS SMM',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      brightness: Brightness.dark,
      scaffoldBackgroundColor: _bg,
      colorScheme: ColorScheme.fromSeed(seedColor: _gold, brightness: Brightness.dark, surface: _panel),
      appBarTheme: const AppBarTheme(backgroundColor: _bg, foregroundColor: Colors.white, elevation: 0),
      inputDecorationTheme: InputDecorationTheme(
        filled: true, fillColor: const Color(0xFF0D1522),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFF344158))),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: Color(0xFF344158))),
      ),
      cardTheme: CardThemeData(color: _panel, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: const BorderSide(color: Color(0xFF29364A)))),
      useMaterial3: true,
    ),
    home: (_url.isEmpty || _key.isEmpty) ? const _SetupScreen() : const _AuthGate(),
  );
}

class _SetupScreen extends StatelessWidget {
  const _SetupScreen();
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: Padding(
    padding: EdgeInsets.all(28), child: Text('App configuration is missing. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the APK build settings.', textAlign: TextAlign.center),
  )));
}

class _AuthGate extends StatelessWidget {
  const _AuthGate();
  @override
  Widget build(BuildContext context) => StreamBuilder<AuthState>(
    stream: Supabase.instance.client.auth.onAuthStateChange,
    builder: (context, snap) {
      final session = Supabase.instance.client.auth.currentSession;
      return session == null ? const _LoginScreen() : const _HomeScreen();
    },
  );
}

class _LoginScreen extends StatefulWidget {
  const _LoginScreen();
  @override
  State<_LoginScreen> createState() => _LoginScreenState();
}
class _LoginScreenState extends State<_LoginScreen> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _name = TextEditingController();
  bool _signup = false, _busy = false;
  String _message = '';
  Future<void> _submit() async {
    setState(() { _busy = true; _message = ''; });
    try {
      final auth = Supabase.instance.client.auth;
      if (_signup) {
        final r = await auth.signUp(email: _email.text.trim(), password: _password.text, data: {'full_name': _name.text.trim()});
        if (r.session == null) _message = 'Account created. Please confirm your email, then sign in.';
      } else {
        await auth.signInWithPassword(email: _email.text.trim(), password: _password.text);
      }
    } on AuthException catch (e) { _message = e.message; }
      catch (e) { _message = e.toString(); }
    if (mounted) setState(() => _busy = false);
  }
  @override
  void dispose() { _email.dispose(); _password.dispose(); _name.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Center(child: SingleChildScrollView(
    padding: const EdgeInsets.all(24), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 440), child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const _Brand(), const SizedBox(height: 34),
        Text(_signup ? 'Create your account' : 'Welcome back', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
        const SizedBox(height: 8), const Text('Sign in to your social growth workspace', style: TextStyle(color: Colors.white60)),
        const SizedBox(height: 24),
        if (_signup) ...[TextField(controller: _name, decoration: const InputDecoration(labelText: 'Full name')), const SizedBox(height: 12)],
        TextField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
        const SizedBox(height: 12),
        TextField(controller: _password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
        const SizedBox(height: 18),
        FilledButton(onPressed: _busy ? null : _submit, child: Padding(padding: const EdgeInsets.all(12), child: Text(_busy ? 'Please wait…' : _signup ? 'Create account' : 'Sign in'))),
        TextButton(onPressed: () => setState(() { _signup = !_signup; _message = ''; }), child: Text(_signup ? 'Already have an account? Sign in' : 'Create a new account')),
        if (!_signup) TextButton(onPressed: () async {
          if (_email.text.trim().isEmpty) { setState(() => _message = 'Enter your email first.'); return; }
          try { await Supabase.instance.client.auth.resetPasswordForEmail(_email.text.trim(), redirectTo: 'https://waqas-smm.vercel.app'); setState(() => _message = 'Password reset email sent.'); }
          catch (e) { setState(() => _message = e.toString()); }
        }, child: const Text('Forgot password?')),
        if (_message.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_message, style: const TextStyle(color: _gold))),
      ],
    )),
  ))));
}

class _Brand extends StatelessWidget {
  const _Brand();
  @override
  Widget build(BuildContext context) => Column(children: [
    Container(width: 76, height: 76, decoration: BoxDecoration(borderRadius: BorderRadius.circular(22), border: Border.all(color: _gold.withOpacity(.6)), color: const Color(0xFF171B25)), child: const Center(child: Text('♛', style: TextStyle(fontSize: 36, color: _gold)))),
    const SizedBox(height: 12),
    const Text('WAQAS SMM', style: TextStyle(fontSize: 25, letterSpacing: 2, fontWeight: FontWeight.w900)),
    const Text('SOCIAL MEDIA MARKETING', style: TextStyle(color: _gold, fontSize: 9, letterSpacing: 2)),
  ]);
}

class _HomeScreen extends StatefulWidget {
  const _HomeScreen();
  @override
  State<_HomeScreen> createState() => _HomeScreenState();
}
class _HomeScreenState extends State<_HomeScreen> {
  final db = Supabase.instance.client;
  int _tab = 0;
  bool _loading = true;
  double _balance = 0;
  List<Map<String,dynamic>> _services = [], _orders = [], _transactions = [];
  bool get _admin => db.auth.currentUser?.appMetadata['role'] == 'admin';
  String get _uid => db.auth.currentUser!.id;
  @override
  void initState() { super.initState(); _refresh(); }
  Future<void> _refresh() async {
    try {
      final results = await Future.wait([
        db.from('wallets').select('balance').eq('user_id', _uid).maybeSingle(),
        db.from('services').select('*').order('platform'),
        db.from('orders').select('*').order('created_at', ascending: false).limit(_admin ? 100 : 30),
        db.from('transactions').select('*').order('created_at', ascending: false).limit(50),
      ]);
      if (!mounted) return;
      setState(() {
        _balance = (results[0]?['balance'] as num?)?.toDouble() ?? 0;
        _services = List<Map<String,dynamic>>.from(results[1] as List);
        _orders = List<Map<String,dynamic>>.from(results[2] as List);
        _transactions = List<Map<String,dynamic>>.from(results[3] as List);
        _loading = false;
      });
    } catch (e) { if (mounted) setState(() => _loading = false); }
  }
  String _money(num? n) => NumberFormat.currency(locale: 'en_US', symbol: r'$', decimalDigits: 2).format(n ?? 0);
  Future<void> _createOrder(Map<String,dynamic> service) async {
    final link = TextEditingController(), qty = TextEditingController(text: '1000');
    final ok = await showDialog<bool>(context: context, builder: (ctx) => AlertDialog(
      title: Text('New request · ${service['service_name']}'),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        TextField(controller: link, decoration: const InputDecoration(labelText: 'Post / profile URL')),
        const SizedBox(height: 12), TextField(controller: qty, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Quantity')),
      ]),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Submit'))],
    ));
    if (ok != true) return;
    try {
      await db.rpc('create_order', params: {'p_service_id': service['id'], 'p_post_link': link.text.trim(), 'p_quantity': int.parse(qty.text)});
      _toast('Order request submitted for admin approval.');
      await _refresh();
      if (mounted) setState(() => _tab = 2);
    } catch (e) { _toast(e.toString()); }
  }
  Future<void> _deposit() async {
    final amount = TextEditingController(), reference = TextEditingController();
    String method = 'JazzCash';
    final ok = await showDialog<bool>(context: context, builder: (ctx) => StatefulBuilder(builder: (ctx, setLocal) => AlertDialog(
      title: const Text('Wallet top-up request'),
      content: Column(mainAxisSize: MainAxisSize.min, children: [
        DropdownButtonFormField<String>(value: method, items: ['JazzCash','Easypaisa','Bank Transfer','Binance / USDT'].map((x)=>DropdownMenuItem(value:x,child:Text(x))).toList(), onChanged:(v)=>setLocal(()=>method=v??method)),
        const SizedBox(height: 12), TextField(controller: amount, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Amount (PKR)')),
        const SizedBox(height: 12), TextField(controller: reference, decoration: const InputDecoration(labelText: 'Transaction reference')),
      ]),
      actions: [TextButton(onPressed:()=>Navigator.pop(ctx,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(ctx,true),child:const Text('Send request'))],
    )));
    if (ok != true) return;
    try {
      await db.rpc('create_payment_request', params: {'p_payment_method': method, 'p_amount': double.parse(amount.text), 'p_reference_number': reference.text.trim().isEmpty ? null : reference.text.trim()});
      _toast('Payment request sent for verification.'); await _refresh();
    } catch (e) { _toast(e.toString()); }
  }
  Future<void> _adminAction(String action, String id) async {
    try {
      final key = action.contains('payment') ? 'p_payment_id' : 'p_order_id';
      await db.rpc(action, params: {key: id});
      _toast('Admin action completed.'); await _refresh();
    } catch (e) { _toast(e.toString()); }
  }
  void _toast(String msg) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg))); }
  @override
  Widget build(BuildContext context) {
    final pages = [
      _dashboard(), _servicesPage(), _ordersPage(), _walletPage(), if (_admin) _adminPage(), _accountPage(),
    ];
    final labels = ['Home','Services','Orders','Wallet', if (_admin) 'Admin','Account'];
    final icons = [Icons.dashboard_rounded,Icons.grid_view_rounded,Icons.receipt_long_rounded,Icons.account_balance_wallet_rounded,if (_admin) Icons.admin_panel_settings_rounded,Icons.person_rounded];
    final selected = _tab.clamp(0, pages.length-1);
    return Scaffold(
      appBar: AppBar(title: const Text('WAQAS SMM', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.2)), actions: [IconButton(onPressed: _refresh, icon: const Icon(Icons.refresh)), const Padding(padding: EdgeInsets.only(right: 14), child: Icon(Icons.workspace_premium, color: _gold))]),
      body: _loading ? const Center(child: CircularProgressIndicator(color: _gold)) : RefreshIndicator(color: _gold, onRefresh: _refresh, child: IndexedStack(index: selected, children: pages)),
      bottomNavigationBar: NavigationBar(selectedIndex: selected, onDestinationSelected: (v)=>setState(()=>_tab=v), destinations: List.generate(labels.length, (i)=>NavigationDestination(icon: Icon(icons[i]), label: labels[i]))),
    );
  }
  Widget _dashboard() => ListView(padding: const EdgeInsets.all(16), children: [
    const _Brand(), const SizedBox(height: 22),
    Container(padding: const EdgeInsets.all(22), decoration: BoxDecoration(borderRadius: BorderRadius.circular(22), gradient: const LinearGradient(colors:[Color(0xFF203B5C),Color(0xFF171D37)]), border: Border.all(color: _gold.withOpacity(.3))), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Text('YOUR WALLET BALANCE', style: TextStyle(color: _gold, letterSpacing: 1.5, fontSize: 10)),
      const SizedBox(height: 8), Text(_money(_balance), style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w900)),
      const SizedBox(height: 8), const Text('Grow your brand. Promote smarter.', style: TextStyle(color: Colors.white70)),
      const SizedBox(height: 16), FilledButton(onPressed: ()=>setState(()=>_tab=1), child: const Text('Explore services')),
    ]),
    const SizedBox(height: 18),
    Row(children: [Expanded(child:_stat('Orders',_orders.length.toString(),Icons.receipt_long)), const SizedBox(width:10), Expanded(child:_stat('Services',_services.length.toString(),Icons.widgets)), const SizedBox(width:10), Expanded(child:_stat('Balance',_money(_balance),Icons.wallet))]),
    const SizedBox(height: 22), const Text('AVAILABLE SERVICES',style:TextStyle(fontSize:16,fontWeight:FontWeight.w800)),
    const SizedBox(height: 10), ..._services.where((s)=>s['active']==true).take(5).map((s)=>_serviceCard(s)),
  ]);
  Widget _stat(String label,String value,IconData icon)=>Card(child:Padding(padding:const EdgeInsets.all(12),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(icon,color:_gold),const SizedBox(height:8),Text(value,style:const TextStyle(fontWeight:FontWeight.w800,fontSize:15)),Text(label,style:const TextStyle(color:Colors.white60,fontSize:11))])));
  Widget _servicesPage() => ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Services',style:TextStyle(fontSize:25,fontWeight:FontWeight.w900)),const SizedBox(height:6),const Text('Choose an available service to submit a request.',style:TextStyle(color:Colors.white60)),const SizedBox(height:14),
    ..._services.where((s)=>s['active']==true).map((s)=>_serviceCard(s)),
    if(_services.where((s)=>s['active']==true).isEmpty) const Card(child:Padding(padding:EdgeInsets.all(20),child:Text('No active services are available yet.'))),
  ]);
  Widget _serviceCard(Map<String,dynamic> s)=>Card(child:ListTile(
    leading:CircleAvatar(backgroundColor:_gold.withOpacity(.14),child:const Icon(Icons.auto_awesome,color:_gold)),
    title:Text('${s['platform']??'Service'} · ${s['service_name']??''}',style:const TextStyle(fontWeight:FontWeight.w700)),
    subtitle:Text('${s['description']??''}\n${_money((s['price_per_1000'] as num?)?.toDouble())} / 1,000',style:const TextStyle(color:Colors.white60)),
    isThreeLine:true,trailing:const Icon(Icons.arrow_forward_ios,size:15,color:_gold),
    onTap:()=>_createOrder(s),
  ));
  Widget _ordersPage()=>ListView(padding:const EdgeInsets.all(16),children:[
    const Text('My Orders',style:TextStyle(fontSize:25,fontWeight:FontWeight.w900)),const SizedBox(height:12),
    ..._orders.map((o)=>Card(child:ListTile(
      title:Text('Order ${o['id'].toString().substring(0,8).toUpperCase()}'),
      subtitle:Text('Qty: ${o['quantity']} · ${_money((o['total_cost'] as num?)?.toDouble())}\n${o['status']}'),
      trailing:const Icon(Icons.open_in_new,color:_gold),isThreeLine:true,
    ))),
    if(_orders.isEmpty) const Card(child:Padding(padding:EdgeInsets.all(20),child:Text('Your order history will appear here.'))),
  ]);
  Widget _walletPage()=>ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Wallet',style:TextStyle(fontSize:25,fontWeight:FontWeight.w900)),const SizedBox(height:14),
    Card(child:Padding(padding:const EdgeInsets.all(22),child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('AVAILABLE BALANCE',style:TextStyle(color:_gold,fontSize:10,letterSpacing:1.5)),const SizedBox(height:8),Text(_money(_balance),style:const TextStyle(fontSize:30,fontWeight:FontWeight.w900)),const SizedBox(height:14),FilledButton.icon(onPressed:_deposit,icon:const Icon(Icons.add),label:const Text('Request deposit'))]))),
    const SizedBox(height:12),const Text('Recent transactions',style:TextStyle(fontSize:16,fontWeight:FontWeight.w800)),
    ..._transactions.map((t)=>Card(child:ListTile(title:Text((t['transaction_type']??'Transaction').toString().replaceAll('_',' ')),subtitle:Text(t['status']??''),trailing:Text(_money((t['amount'] as num?)?.toDouble()))))),
  ]);
  Widget _adminPage()=>ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Admin Panel',style:TextStyle(fontSize:25,fontWeight:FontWeight.w900)),const SizedBox(height:12),
    const Text('Pending orders',style:TextStyle(fontWeight:FontWeight.w800)),
    ..._orders.where((o)=>o['status']=='pending').map((o)=>Card(child:ListTile(title:Text('Order ${o['id'].toString().substring(0,8)}'),subtitle:Text('Qty ${o['quantity']} · ${_money((o['total_cost'] as num?)?.toDouble())}'),trailing:PopupMenuButton<String>(onSelected:(v)=>_adminAction(v,o['id'].toString()),itemBuilder:(c)=>[const PopupMenuItem(value:'admin_approve_order',child:Text('Approve & charge')),const PopupMenuItem(value:'admin_reject_order',child:Text('Reject'))])))),
    const SizedBox(height:16),const Text('Payment requests',style:TextStyle(fontWeight:FontWeight.w800)),
    const Text('Payment verification list is available in the web admin until its native view is added.',style:TextStyle(color:Colors.white60)),
  ]);
  Widget _accountPage()=>ListView(padding:const EdgeInsets.all(16),children:[
    const Text('Account',style:TextStyle(fontSize:25,fontWeight:FontWeight.w900)),const SizedBox(height:12),
    Card(child:ListTile(leading:const Icon(Icons.person,color:_gold),title:Text(db.auth.currentUser?.email??''),subtitle:Text(_admin?'Administrator':'Customer'))),
    Card(child:ListTile(leading:const Icon(Icons.support_agent,color:_gold),title:const Text('Telegram support'),subtitle:const Text('@redlofer'),onTap:()=>_toast('Contact @redlofer on Telegram.'))),
    Card(child:ListTile(leading:const Icon(Icons.logout,color:_gold),title:const Text('Sign out'),onTap:()=>db.auth.signOut())),
  ]);
}
