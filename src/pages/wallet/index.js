import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Header from '../../components/header';
import Footer from '../../components/footer';

let Web3Cached = null;

function Wallet() {
  const [isWeb3Ready, setIsWeb3Ready] = useState(false);
  const [web3Error, setWeb3Error] = useState('');
  const [account, setAccount] = useState('');
  const [balanceEth, setBalanceEth] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [amountEth, setAmountEth] = useState('');
  const [txHash, setTxHash] = useState('');
  const [txError, setTxError] = useState('');

  const web3 = useMemo(() => {
    if (!isWeb3Ready || !window.ethereum || !Web3Cached) return null;
    try {
      return new Web3Cached(window.ethereum);
    } catch (e) {
      return null;
    }
  }, [isWeb3Ready]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const mod = await import('web3');
        Web3Cached = mod.default || mod;
        if (mounted) setIsWeb3Ready(true);
      } catch (e) {
        if (mounted) setWeb3Error('Failed to load Web3 library.');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const loadBalance = useCallback(async (addr) => {
    if (!web3 || !addr) return;
    try {
      const wei = await web3.eth.getBalance(addr);
      const eth = Web3Cached.utils.fromWei(wei, 'ether');
      setBalanceEth(eth);
    } catch (e) {
      setBalanceEth('');
    }
  }, [web3]);

  const handleConnect = useCallback(async () => {
    if (!window.ethereum) {
      setWeb3Error('No wallet found. Please install MetaMask.');
      return;
    }
    setIsConnecting(true);
    setWeb3Error('');
    try {
      await window.ethereum.request({ method: 'eth_requestAccounts' });
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      const addr = accounts && accounts.length > 0 ? accounts[0] : '';
      setAccount(addr);
      await loadBalance(addr);
    } catch (e) {
      setWeb3Error(e && e.message ? e.message : 'Failed to connect wallet.');
    } finally {
      setIsConnecting(false);
    }
  }, [loadBalance]);

  useEffect(() => {
    if (!window.ethereum) return;
    const handleAccountsChanged = (accs) => {
      const addr = accs && accs.length > 0 ? accs[0] : '';
      setAccount(addr);
      setTxHash('');
      setTxError('');
      loadBalance(addr);
    };
    window.ethereum.on && window.ethereum.on('accountsChanged', handleAccountsChanged);
    return () => {
      window.ethereum.removeListener && window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
    };
  }, [loadBalance]);

  const handleSend = useCallback(async (e) => {
    e.preventDefault();
    setTxHash('');
    setTxError('');
    if (!web3 || !account) {
      setTxError('Connect your wallet first.');
      return;
    }
    if (!recipient || !Web3Cached.utils.isAddress(recipient)) {
      setTxError('Enter a valid recipient address.');
      return;
    }
    if (!amountEth || Number(amountEth) <= 0) {
      setTxError('Enter a valid amount.');
      return;
    }
    setIsSending(true);
    try {
      const valueWei = Web3Cached.utils.toWei(amountEth, 'ether');
      const tx = { from: account, to: recipient, value: valueWei };
      const hash = await web3.eth.sendTransaction(tx);
      // In some providers, sendTransaction resolves to receipt; in others, returns hash via events.
      if (typeof hash === 'string') {
        setTxHash(hash);
      } else if (hash && hash.transactionHash) {
        setTxHash(hash.transactionHash);
      } else {
        setTxHash('Transaction sent');
      }
      await loadBalance(account);
    } catch (e) {
      setTxError(e && e.message ? e.message : 'Transaction failed.');
    } finally {
      setIsSending(false);
    }
  }, [web3, account, recipient, amountEth, loadBalance]);

  const receiveLink = useMemo(() => {
    if (!account) return '';
    // EIP-681 payment request link
    return `ethereum:${account}`;
  }, [account]);

  return (
    <div>
      <Header />
      <div className="container" style={{ paddingTop: 24, paddingBottom: 24 }}>
        <h2>Wallet</h2>
        {web3Error && (
          <div className="alert alert-danger" role="alert">{web3Error}</div>
        )}
        <div className="card mb-3">
          <div className="card-body">
            <h5 className="card-title">Connection</h5>
            <button className="btn btn-primary" onClick={handleConnect} disabled={isConnecting}>
              {account ? 'Reconnect' : 'Connect Wallet'}
            </button>
            {account && (
              <div style={{ marginTop: 12 }}>
                <div><strong>Address:</strong> {account}</div>
                <div><strong>Balance:</strong> {balanceEth ? `${balanceEth} ETH` : '-'}</div>
              </div>
            )}
          </div>
        </div>

        <div className="card mb-3">
          <div className="card-body">
            <h5 className="card-title">Send ETH</h5>
            <form onSubmit={handleSend}>
              <div className="form-group">
                <label>Recipient</label>
                <input type="text" className="form-control" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="0x..." />
              </div>
              <div className="form-group" style={{ marginTop: 12 }}>
                <label>Amount (ETH)</label>
                <input type="number" step="any" className="form-control" value={amountEth} onChange={(e) => setAmountEth(e.target.value)} placeholder="0.01" />
              </div>
              <button type="submit" className="btn btn-success" style={{ marginTop: 12 }} disabled={isSending}>
                {isSending ? 'Sending...' : 'Send'}
              </button>
            </form>
            {txError && <div className="alert alert-danger" role="alert" style={{ marginTop: 12 }}>{txError}</div>}
            {txHash && <div className="alert alert-info" role="alert" style={{ marginTop: 12 }}>Tx: {txHash}</div>}
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h5 className="card-title">Receive ETH</h5>
            {account ? (
              <div>
                <div><strong>Your Address:</strong> {account}</div>
                <div style={{ marginTop: 8 }}>
                  <a href={receiveLink}>Payment link</a>
                </div>
              </div>
            ) : (
              <div>Connect your wallet to see your address.</div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}

export default Wallet;


