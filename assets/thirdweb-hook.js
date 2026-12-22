/* ============================================================================
   ThirdwebConnectHook — the reusable ThirdWeb Connect hook for LuxeVault
   and for the MAP™️ ThirdWeb Secure Connect button.

   This is a distinct, self-contained module. It runs the connect button:
   the real ThirdWeb v5 wallet flows through the SDK's documented
   non-React path (portal.thirdweb.com, TypeScript SDK):
   createThirdwebClient + inAppWallet + wallet.connect({ client, strategy })
   for the in-app wallet (social OAuth — Google, Apple, Facebook — email,
   and passkey), and createWallet(id) + wallet.connect({ client }) for the
   external wallets. The Robinhood entry is createWallet with the SDK's
   Robinhood Wallet ID, "com.robinhood.wallet": Robinhood is reached
   through WalletConnect, but pointed at the Robinhood app itself (the
   app named simply "Wallet" on the member's device) — the SDK
   deep-links to that app instead of opening the generic WalletConnect
   modal, whose wallet list reopens whichever wallet was connected
   last (MetaMask, in the member's reported test). A generic
   WalletConnect flow (createWallet("walletConnect") with the official
   QR modal) remains available as connectWalletConnect below, but the
   LuxeVault sheet does not use it. The ConnectButton is React-only,
   so it is not used.

   CONFIGURATION (fixed for the MAP™️ / LuxeVault ecosystem)
   - Public MAP™️ client ID only: dbc43f4d2bbd9ede24fe4b4a0cd6ea99.
     No secret key ever appears here; the secret key is server-side only.
   - ThirdWeb SDK version: 5.103.0, loaded lazily from
     https://esm.sh/thirdweb@5.103.0 via dynamic import() only when a
     connect control is tapped. This file itself is a classic script.
   - Chain path: everything connects through Ethereum mainnet
     (chain ID 1) first, then rolls to BNB Smart Chain (chain ID 56).
     The SDK chain definitions are exposed on the loaded SDK object
     (loadSdk() resolves to { client, ethChain, bscChain, ... }).

   DOM CONTRACT (the connect sheet markup the hook drives)
   The host page provides one connect sheet with these ids:
     #tw-backdrop, #tw-sheet, #tw-context, #tw-status, #tw-close,
     #tw-email-form, #tw-email, #tw-code-field, #tw-code-actions,
     #tw-code, #tw-email-verify
   Inside #tw-sheet:
     - buttons with [data-tw-strategy="google|apple|facebook|passkey"]
       run the in-app wallet strategies;
     - buttons with [data-tw-wallet="<wallet id>"] and
       [data-tw-wallet-name="<label>"] run external wallets. Documented
       ThirdWeb v5 wallet IDs: MetaMask "io.metamask",
       Coinbase Wallet "com.coinbase.wallet",
       Trust Wallet "com.trustwallet.app",
       Robinhood Wallet "com.robinhood.wallet" (Robinhood reached
       through WalletConnect, deep-linking to the Robinhood app).
     - a button with [data-tw-walletconnect] and
       [data-tw-wallet-name="<label>"] runs the generic WalletConnect
       flow (the SDK's generic WalletConnect wallet, ID
       "walletConnect"). The LuxeVault sheet carries no such button:
       its WalletConnect route is the Robinhood entry above.
   Anywhere in the host page:
     - any element with [data-tw-connect] and an optional
       [data-tw-context="..."] label opens the connect sheet.

   INTERFACE — window.ThirdwebConnectHook
     CLIENT_ID            string  the public MAP™️ client ID above
     TW_VERSION           string  the pinned SDK version
     CHAIN_ID_ETHEREUM    number  1
     CHAIN_ID_BSC         number  56
     open(contextLabel)   open the connect sheet (optional context text)
     close()              close the connect sheet
     disconnect()         disconnect the connected wallet, if any
     connectWith(strategy, extra?)
                          run an in-app strategy:
                          "google" | "apple" | "facebook" | "passkey" |
                          "email" (extra = { email, verificationCode })
     connectExternal(walletId, walletName)
                          connect an external wallet by its ThirdWeb ID
     connectWalletConnect(walletName)
                          connect through the generic WalletConnect
                          wallet (createWallet("walletConnect")) opened
                          with its official QR modal, where the member
                          picks or scans with their WalletConnect
                          wallet. Retained for hosts that want the
                          generic modal; the LuxeVault sheet instead
                          points its WalletConnect route at Robinhood
                          Wallet via connectExternal with the
                          "com.robinhood.wallet" ID
     sendEmailCode()      send the email sign-in code (reads #tw-email)
     loadSdk()            Promise for the loaded SDK object:
                          { client, inAppWallet, createWallet,
                            preAuthenticate, hasStoredPasskey,
                            getContract, readContract,
                            getWalletBalance, linkProfile,
                            getProfiles, prepareContractCall,
                            sendTransaction, prepareTransaction,
                            getContractEvents, transferEvent,
                            getRpcClient, ethGetBlockByNumber,
                            ethChain, bscChain }
                          The last four are the statement reads:
                          getContractEvents (from the main entry)
                          with the ERC-20 transferEvent (from the
                          extensions/erc20 entry) lists a token's
                          Transfer events, and getRpcClient +
                          ethGetBlockByNumber (from the rpc entry)
                          read a block's timestamp — together they
                          let a host page list the connected
                          wallet's own token movements with dates,
                          through the same client and chains as
                          the balance reads.
     linkProfile(strategy, extra?)
                          link a new sign-in method (ThirdWeb's
                          documented linkProfile) to the connected
                          in-app wallet, so that method can then
                          sign into the same wallet — the recovery /
                          backup mechanism in-app wallets support.
                          extra is merged into the link arguments
                          (e.g. { type: "sign-up" } for a passkey).
     getProfiles()        Promise for the profiles linked to the
                          connected in-app wallet, or null when the
                          SDK load does not provide it.
     getAddress()         connected wallet address, or null
     getAccount()         connected account object, or null
     getWallet()          the active wallet (external first), or null
     getWalletName()      the wallet app the member connected with —
                          "MetaMask", "Coinbase Wallet", "Trust Wallet",
                          or "Robinhood Wallet" for an external wallet,
                          "Wallet Connect" for a generic WalletConnect
                          connection, "ThirdWeb Wallet" for the in-app
                          wallet — or null when no wallet is connected. This is the human-readable label the
                          host app shows instead of the hex address.
     getWalletId()        the connected wallet's ThirdWeb ID, or null
     truncateAddress(a)   an address shortened to 10 characters of the
                          address itself: the first 6, an ellipsis, and
                          the last 4 (e.g. 0x68a0…46F2)
     onConnect(fn)        register a callback run after every completed
                          connection, called as fn(address, walletName).
                          Register before the member connects. This is
                          how a host app (LuxeVault, or MAP™️'s Secure
                          Connect button) receives the signed-in address
                          and the wallet app it came from.
   A completed connection closes the sheet and runs the onConnect
   callbacks with the wallet address. If the SDK cannot run where the
   page is embedded (its OAuth popup / sign-in window, or the external
   wallet's own window, blocked), the sheet says so plainly and nothing
   is faked as connected.

   ONE CONNECTION, HELD
   The member signs in once, at the beginning. The connection is
   static from then on: a [data-tw-connect] control tapped while a
   wallet is already connected does NOT reopen the connect sheet —
   the action it belongs to runs from the established connection.
   The sheet opens only when no wallet is connected.

   BACK-COMPATIBILITY
   window.LuxeVaultThirdweb is kept as an alias of this same object.
   ============================================================================ */
window.ThirdwebConnectHook = (function () {
  var CLIENT_ID = 'dbc43f4d2bbd9ede24fe4b4a0cd6ea99';
  var TW_VERSION = '5.103.0';
  var TW_BASE = 'https://esm.sh/thirdweb@' + TW_VERSION;
  var CHAIN_ID_ETHEREUM = 1;
  var CHAIN_ID_BSC = 56;

  var sdkPromise = null;
  var wallet = null;
  var extWallet = null;
  var account = null;
  var activeWalletName = null;
  var activeWalletId = null;
  var contextLabel = '';
  var connectCallbacks = [];

  /* Wallet app labels by ThirdWeb wallet ID — the name of the app
     the member connected with, shown in place of the hex address. */
  var WALLET_NAMES = {
    'io.metamask': 'MetaMask',
    'com.coinbase.wallet': 'Coinbase Wallet',
    'com.trustwallet.app': 'Trust Wallet',
    'com.robinhood.wallet': 'Robinhood Wallet',
    'walletConnect': 'Wallet Connect',
    'inAppWallet': 'ThirdWeb Wallet'
  };

  /* Shorten an address to 10 characters of the address itself:
     the first 6, an ellipsis, and the last 4. */
  function truncateAddress(address) {
    if (!address) return null;
    return address.length > 12
      ? address.slice(0, 6) + '\u2026' + address.slice(-4)
      : address;
  }

  var backdrop, sheet, statusEl, emailInput, codeField,
      codeActions, codeInput;

  function setStatus(msg, isError) {
    if (!statusEl) return;
    if (!msg) { statusEl.hidden = true; statusEl.textContent = ''; return; }
    statusEl.hidden = false;
    statusEl.textContent = msg;
    statusEl.classList.toggle('is-error', !!isError);
  }
  function setBusy(busy) {
    if (!sheet) return;
    Array.prototype.forEach.call(
      sheet.querySelectorAll('.tw-btn'),
      function (btn) { btn.disabled = busy; }
    );
  }

  /* Load the SDK's ES modules from its CDN build, once.
     inAppWallet and createWallet are exported from the main
     entry; the in-app helpers (preAuthenticate,
     hasStoredPasskey) come from the wallets/in-app entry. */
  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = (async function () {
      var core = await import(TW_BASE);
      var inAppWallet = core.inAppWallet;
      var createWallet = core.createWallet;
      if (!inAppWallet || !createWallet) {
        var walletsMod = await import(TW_BASE + '/wallets');
        inAppWallet = inAppWallet || walletsMod.inAppWallet;
        createWallet = createWallet || walletsMod.createWallet;
      }
      var preAuthenticate = core.preAuthenticate || null;
      var hasStoredPasskey = core.hasStoredPasskey || null;
      if (!preAuthenticate || !hasStoredPasskey) {
        try {
          var inAppMod = await import(TW_BASE + '/wallets/in-app');
          preAuthenticate = preAuthenticate || inAppMod.preAuthenticate;
          hasStoredPasskey = hasStoredPasskey || inAppMod.hasStoredPasskey;
        } catch (e) { /* social OAuth below does not need them */ }
      }
      /* Profile linking (linkProfile / getProfiles — the in-app
         wallet's documented way to add a sign-in method that can
         then recover the same wallet) and the transaction helpers
         (prepareContractCall / sendTransaction / prepareTransaction
         — used by the host page to sign and submit transfers from
         the connected account). Each is resolved from the main
         entry first, then from its submodule entry; any that the
         SDK load does not provide stays null and the caller says
         so plainly instead of faking the step. */
      var linkProfileFn = core.linkProfile || null;
      var getProfilesFn = core.getProfiles || null;
      if (!linkProfileFn || !getProfilesFn) {
        try {
          var walletsLinkMod = await import(TW_BASE + '/wallets');
          linkProfileFn = linkProfileFn || walletsLinkMod.linkProfile || null;
          getProfilesFn = getProfilesFn || walletsLinkMod.getProfiles || null;
        } catch (e) { /* linking unavailable in this load */ }
      }
      var prepareContractCallFn = core.prepareContractCall || null;
      var sendTransactionFn = core.sendTransaction || null;
      var prepareTransactionFn = core.prepareTransaction || null;
      if (!prepareContractCallFn || !sendTransactionFn) {
        try {
          var txMod = await import(TW_BASE + '/transactions');
          prepareContractCallFn = prepareContractCallFn || txMod.prepareContractCall || null;
          sendTransactionFn = sendTransactionFn || txMod.sendTransaction || null;
          prepareTransactionFn = prepareTransactionFn || txMod.prepareTransaction || null;
        } catch (e) { /* transfers unavailable in this load */ }
      }
      /* Statement reads (getContractEvents from the main
         entry, the ERC-20 transferEvent from the
         extensions/erc20 entry, and the block reads
         getRpcClient / eth_getBlockByNumber from the rpc
         entry): the host page uses them to list the connected
         wallet's own token movements, with dates, through
         this same client. Resolved with the same
         main-entry-first pattern; any the SDK load does not
         provide stays null and the caller says so plainly
         instead of faking a statement. */
      var getContractEventsFn = core.getContractEvents || null;
      var transferEventFn = core.transferEvent || null;
      if (!transferEventFn) {
        try {
          var erc20Mod = await import(TW_BASE + '/extensions/erc20');
          transferEventFn = erc20Mod.transferEvent || null;
        } catch (e) { /* statement reads unavailable in this load */ }
      }
      var getRpcClientFn = core.getRpcClient || null;
      var ethGetBlockByNumberFn = core.eth_getBlockByNumber || null;
      if (!getRpcClientFn || !ethGetBlockByNumberFn) {
        try {
          var rpcMod = await import(TW_BASE + '/rpc');
          getRpcClientFn = getRpcClientFn || rpcMod.getRpcClient || null;
          ethGetBlockByNumberFn = ethGetBlockByNumberFn || rpcMod.eth_getBlockByNumber || null;
        } catch (e) { /* block reads unavailable in this load */ }
      }
      if (!core.createThirdwebClient || !inAppWallet) {
        throw new Error('ThirdWeb SDK did not load as expected.');
      }
      /* Chains: everything connects through Ethereum mainnet
         (chain ID 1) first, then rolls to BNB Smart Chain
         (chain 56). Prefer the SDK's own chain definitions;
         fall back to defineChain by ID so the roll still runs. */
      var ethChain = null, bscChain = null;
      try {
        var chainsMod = await import(TW_BASE + '/chains');
        ethChain = chainsMod.ethereum || null;
        bscChain = chainsMod.bsc || null;
      } catch (e) { /* defineChain fallback below */ }
      if (!ethChain && core.defineChain) ethChain = core.defineChain({ id: CHAIN_ID_ETHEREUM });
      if (!bscChain && core.defineChain) bscChain = core.defineChain({ id: CHAIN_ID_BSC });
      if (!ethChain) ethChain = { id: CHAIN_ID_ETHEREUM };
      if (!bscChain) bscChain = { id: CHAIN_ID_BSC };
      return {
        client: core.createThirdwebClient({ clientId: CLIENT_ID }),
        inAppWallet: inAppWallet,
        createWallet: createWallet || null,
        preAuthenticate: preAuthenticate,
        hasStoredPasskey: hasStoredPasskey,
        getContract: core.getContract || null,
        readContract: core.readContract || null,
        getWalletBalance: core.getWalletBalance || null,
        linkProfile: linkProfileFn,
        getProfiles: getProfilesFn,
        prepareContractCall: prepareContractCallFn,
        sendTransaction: sendTransactionFn,
        prepareTransaction: prepareTransactionFn,
        getContractEvents: getContractEventsFn,
        transferEvent: transferEventFn,
        getRpcClient: getRpcClientFn,
        ethGetBlockByNumber: ethGetBlockByNumberFn,
        ethChain: ethChain,
        bscChain: bscChain
      };
    })();
    /* A failed load may be retried on the next tap. */
    sdkPromise.catch(function () { sdkPromise = null; });
    return sdkPromise;
  }

  function blockedMessage(err, external) {
    var detail = err && err.message ? ' (' + err.message + ')' : '';
    var how = external
      ? 'Connecting an external wallet opens the wallet itself ' +
        'or a WalletConnect window, which an embedded preview ' +
        'can block'
      : 'ThirdWeb sign-in opens its own OAuth window, which an ' +
        'embedded preview can block';
    return 'ThirdWeb could not complete the connection here' + detail +
      '. Nothing was connected. ' + how + ' — open this page as ' +
      'its own page and try again.';
  }

  function getAddress() {
    try {
      if (account && account.address) return account.address;
      var active = extWallet || wallet;
      if (active && active.getAccount) {
        var acct = active.getAccount();
        if (acct && acct.address) return acct.address;
      }
    } catch (e) { /* address is a label only; connection stands */ }
    return null;
  }
  function getAccount() { return account; }
  function getWallet() { return extWallet || wallet; }
  function getWalletName() {
    if (activeWalletName) return activeWalletName;
    try {
      var active = extWallet || wallet;
      if (active && active.id && WALLET_NAMES[active.id]) {
        return WALLET_NAMES[active.id];
      }
      if (wallet) return 'ThirdWeb Wallet';
    } catch (e) { /* label only; connection stands */ }
    return null;
  }
  function getWalletId() { return activeWalletId; }
  function onConnect(fn) {
    if (typeof fn === 'function') connectCallbacks.push(fn);
  }

  function onConnected() {
    var address = getAddress();
    var name = getWalletName();
    closeSheet();
    connectCallbacks.forEach(function (fn) {
      try { fn(address, name); } catch (e) { /* host callback only */ }
    });
  }

  async function connectWith(strategy, extra) {
    setBusy(true);
    setStatus('Opening ThirdWeb…');
    try {
      var sdk = await loadSdk();
      if (!wallet) wallet = sdk.inAppWallet();
      var opts = { client: sdk.client, strategy: strategy };
      if (extra) {
        Object.keys(extra).forEach(function (k) { opts[k] = extra[k]; });
      }
      if (strategy === 'passkey') {
        var has = false;
        if (sdk.hasStoredPasskey) {
          has = await sdk.hasStoredPasskey(sdk.client);
        }
        opts.type = has ? 'sign-in' : 'sign-up';
      }
      account = await wallet.connect(opts);
      activeWalletId = 'inAppWallet';
      activeWalletName = 'ThirdWeb Wallet';
      onConnected();
    } catch (err) {
      setStatus(blockedMessage(err), true);
    } finally {
      setBusy(false);
    }
  }

  /* External wallets (MetaMask, Coinbase Wallet, Trust
     Wallet): createWallet with the wallet's documented
     ThirdWeb v5 ID, then connect with the client only —
     no strategy. A completed connection lands exactly
     like the in-app flow, through onConnected above. */
  async function connectExternal(walletId, walletName) {
    setBusy(true);
    setStatus('Opening ' + walletName + '…');
    try {
      var sdk = await loadSdk();
      if (!sdk.createWallet) {
        throw new Error('External wallet support is unavailable in this SDK load.');
      }
      extWallet = sdk.createWallet(walletId);
      account = await extWallet.connect({ client: sdk.client });
      activeWalletId = walletId;
      activeWalletName = walletName || WALLET_NAMES[walletId] || null;
      onConnected();
    } catch (err) {
      extWallet = null;
      setStatus(blockedMessage(err, true), true);
    } finally {
      setBusy(false);
    }
  }

  /* Wallet Connect (generic): the SDK's generic WalletConnect
     wallet, ThirdWeb v5 wallet ID "walletConnect". createWallet
     with that ID, then connect with the client and the
     documented walletConnect options (WCConnectOptions in the
     SDK's wallet-connect types) asking for the official
     WalletConnect QR modal — the modal where the member picks
     or scans with their WalletConnect wallet. That modal
     reopens whichever wallet was connected last, so the
     LuxeVault sheet does not use this flow: its WalletConnect
     route is Robinhood Wallet, connected through
     connectExternal with the "com.robinhood.wallet" ID, which
     deep-links to the Robinhood app itself. This generic flow
     is retained for hosts that want the modal.
     No separate WalletConnect project ID is passed: the SDK's
     WalletConnectConfig documents that when no projectId is
     given, a default projectId created by thirdweb is used, so
     the flow runs on the existing client configuration alone.
     A completed connection lands exactly like the external
     wallets above, through onConnected. */
  async function connectWalletConnect(walletName) {
    setBusy(true);
    setStatus('Opening ' + walletName + '…');
    try {
      var sdk = await loadSdk();
      if (!sdk.createWallet) {
        throw new Error('WalletConnect support is unavailable in this SDK load.');
      }
      extWallet = sdk.createWallet('walletConnect');
      account = await extWallet.connect({
        client: sdk.client,
        walletConnect: { showQrModal: true }
      });
      activeWalletId = 'walletConnect';
      activeWalletName = walletName || WALLET_NAMES['walletConnect'];
      onConnected();
    } catch (err) {
      extWallet = null;
      setStatus(blockedMessage(err, true), true);
    } finally {
      setBusy(false);
    }
  }

  /* Link a new sign-in method to the connected in-app wallet
     (ThirdWeb's documented linkProfile): once linked, that
     method signs into the same wallet — this is the recovery /
     backup mechanism in-app wallets support, and the only one
     this hook offers. It applies to the in-app wallet only; an
     external wallet is backed up by its own app. The SDK's
     linkProfile is called in its documented (wallet, args)
     form, or the args-only form when the loaded build declares
     a single parameter. Errors propagate to the caller, which
     reports them plainly — nothing is presented as linked that
     was not. No private key or seed phrase is ever requested,
     displayed, or stored here. */
  async function linkProfile(strategy, extra) {
    var sdk = await loadSdk();
    if (!sdk.linkProfile) {
      throw new Error('Profile linking is not available in this SDK load.');
    }
    if (!wallet || extWallet) {
      throw new Error(
        'Linking a sign-in method applies to the ThirdWeb ' +
        'in-app wallet \u2014 connect with the ThirdWeb Wallet first.');
    }
    var args = { client: sdk.client, strategy: strategy };
    if (extra) {
      Object.keys(extra).forEach(function (k) { args[k] = extra[k]; });
    }
    if (sdk.linkProfile.length >= 2) {
      return sdk.linkProfile(wallet, args);
    }
    args.wallet = wallet;
    return sdk.linkProfile(args);
  }

  /* The profiles currently linked to the connected in-app
     wallet, or null when this SDK load does not provide them. */
  async function getProfiles() {
    var sdk = await loadSdk();
    if (!sdk.getProfiles || !wallet || extWallet) return null;
    try {
      if (sdk.getProfiles.length >= 2) {
        return await sdk.getProfiles(sdk.client, wallet);
      }
      return await sdk.getProfiles(wallet);
    } catch (e) { return null; }
  }

  async function sendEmailCode() {
    var email = emailInput.value.trim();
    if (!email) { setStatus('Enter your email first.', true); return; }
    setBusy(true);
    setStatus('Sending your sign-in code…');
    try {
      var sdk = await loadSdk();
      if (!sdk.preAuthenticate) {
        throw new Error('Email sign-in is unavailable in this SDK load.');
      }
      await sdk.preAuthenticate({
        client: sdk.client, strategy: 'email', email: email
      });
      codeField.hidden = false;
      codeActions.hidden = false;
      setStatus('Code sent — check your email, enter the code, then verify.');
      codeInput.focus({ preventScroll: true });
    } catch (err) {
      setStatus(blockedMessage(err), true);
    } finally {
      setBusy(false);
    }
  }

  function openSheet(context) {
    contextLabel = context || '';
    var ctxEl = document.getElementById('tw-context');
    if (ctxEl) {
      ctxEl.textContent = contextLabel
        ? 'Connect your wallet with ThirdWeb to continue: ' +
          contextLabel + '. Social sign-in opens in ThirdWeb\u2019s ' +
          'secure OAuth window.'
        : 'Connect your wallet with ThirdWeb to continue. Social ' +
          'sign-in opens in ThirdWeb\u2019s secure OAuth window.';
    }
    setStatus('');
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
  }
  function closeSheet() {
    if (!sheet || !sheet.classList.contains('is-open')) return;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
  }

  function disconnect() {
    [wallet, extWallet].forEach(function (w) {
      try {
        if (w && w.disconnect) {
          var r = w.disconnect();
          if (r && r.catch) r.catch(function () {});
        }
      } catch (e) { /* already disconnected */ }
    });
    wallet = null;
    extWallet = null;
    account = null;
    activeWalletName = null;
    activeWalletId = null;
  }

  /* ---- DOM wiring: the connect sheet and every [data-tw-connect]
     control in the host page. ---- */
  backdrop = document.getElementById('tw-backdrop');
  sheet = document.getElementById('tw-sheet');
  statusEl = document.getElementById('tw-status');
  emailInput = document.getElementById('tw-email');
  codeField = document.getElementById('tw-code-field');
  codeActions = document.getElementById('tw-code-actions');
  codeInput = document.getElementById('tw-code');

  if (sheet) {
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-tw-connect]'),
      function (btn) {
        btn.addEventListener('click', function () {
          /* The connection is made once and held: while a wallet
             is connected, an action control runs from that
             connection and the sheet does not open again. */
          if (getAddress()) return;
          openSheet(btn.getAttribute('data-tw-context') || '');
        });
      }
    );
    Array.prototype.forEach.call(
      sheet.querySelectorAll('[data-tw-strategy]'),
      function (btn) {
        btn.addEventListener('click', function () {
          connectWith(btn.getAttribute('data-tw-strategy'));
        });
      }
    );
    Array.prototype.forEach.call(
      sheet.querySelectorAll('[data-tw-wallet]'),
      function (btn) {
        btn.addEventListener('click', function () {
          connectExternal(
            btn.getAttribute('data-tw-wallet'),
            btn.getAttribute('data-tw-wallet-name') || 'your wallet'
          );
        });
      }
    );
    Array.prototype.forEach.call(
      sheet.querySelectorAll('[data-tw-walletconnect]'),
      function (btn) {
        btn.addEventListener('click', function () {
          connectWalletConnect(
            btn.getAttribute('data-tw-wallet-name') || 'Wallet Connect'
          );
        });
      }
    );
    var emailForm=document.getElementById('tw-email-form'); if(emailForm) emailForm
      .addEventListener('submit', function (e) {
        e.preventDefault();
        sendEmailCode();
      });
    document.getElementById('tw-email-verify')
      .addEventListener('click', function () {
        var email = emailInput.value.trim();
        var code = codeInput.value.trim();
        if (!email || !code) {
          setStatus('Enter your email and the code sent to it.', true);
          return;
        }
        connectWith('email', { email: email, verificationCode: code });
      });
    document.getElementById('tw-close')
      .addEventListener('click', closeSheet);
    backdrop.addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeSheet();
    });
  }

  return {
    CLIENT_ID: CLIENT_ID,
    TW_VERSION: TW_VERSION,
    CHAIN_ID_ETHEREUM: CHAIN_ID_ETHEREUM,
    CHAIN_ID_BSC: CHAIN_ID_BSC,
    open: openSheet,
    close: closeSheet,
    disconnect: disconnect,
    connectWith: connectWith,
    connectExternal: connectExternal,
    connectWalletConnect: connectWalletConnect,
    linkProfile: linkProfile,
    getProfiles: getProfiles,
    sendEmailCode: sendEmailCode,
    loadSdk: loadSdk,
    getAddress: getAddress,
    getAccount: getAccount,
    getWallet: getWallet,
    getWalletName: getWalletName,
    getWalletId: getWalletId,
    truncateAddress: truncateAddress,
    onConnect: onConnect
  };
})();

/* Back-compatibility alias: LuxeVault's existing code refers to the
   hook as window.LuxeVaultThirdweb. */
window.LuxeVaultThirdweb = window.ThirdwebConnectHook;
