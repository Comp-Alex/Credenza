import { useEffect, useState } from 'react'
import { api } from '../api/client.js'

export default function AdminWorkspace({ onLogout }) {
  const [data, setData] = useState(null)
  const [subscriptionRequests, setSubscriptionRequests] = useState([])
  const [prototypeSubscriptions, setPrototypeSubscriptions] = useState([])
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState({ type: '', message: '' })

  async function reloadOverview() {
    const [overview, subscriptions] = await Promise.all([api.admin.overview(), api.admin.subscriptionRequests()])
    setData(overview)
    setSubscriptionRequests(subscriptions.requests || [])
    setPrototypeSubscriptions(subscriptions.prototypeSubscriptions || [])
  }

  async function changeStatus(account, action) {
    try {
      await api.admin.accountStatus(account.id, action)
      await reloadOverview()
      setStatus({ type: 'success', message: `${account.displayName || account.email} was ${action === 'restore' ? 'restored' : action === 'suspend' ? 'suspended' : 'archived'}.` })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function changeRole(account, role) {
    try {
      await api.admin.accountRole(account.id, role)
      await reloadOverview()
      setStatus({ type: 'success', message: `${account.displayName || account.email} is now ${role}.` })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function deleteAccount(account) {
    if (!window.confirm(`Permanently delete ${account.displayName || account.email}? This cannot be undone.`)) return
    try {
      await api.admin.deleteAccount(account.id)
      await reloadOverview()
      setStatus({ type: 'success', message: `${account.displayName || account.email} was deleted.` })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function reviewSubscription(subscriptionRequest, decision) {
    const notes = window.prompt(`${decision === 'approved' ? 'Confirm payment and activate' : 'Reject'} ${subscriptionRequest.planName}. Optional reviewer note:`)
    if (notes === null) return
    let periodEnd
    if (decision === 'approved' && subscriptionRequest.billingInterval === 'negotiable') {
      periodEnd = window.prompt('Enter the negotiated subscription end date (YYYY-MM-DD):')
      if (!periodEnd) return
    }
    try {
      await api.admin.reviewSubscriptionRequest(subscriptionRequest.id, decision, notes, periodEnd)
      await reloadOverview()
      setStatus({ type: 'success', message: decision === 'approved' ? `${subscriptionRequest.planName} activated after manual payment confirmation.` : 'Subscription request rejected.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  async function reviewVerification(verificationRequest, decision) {
    const notes = window.prompt(`${decision === 'approved' ? 'Approve' : 'Reject'} this verification request. Add reviewer feedback:`)
    if (notes === null) return
    try {
      await api.admin.reviewVerificationRequest(verificationRequest.id, decision, notes)
      await reloadOverview()
      setStatus({ type: 'success', message: decision === 'approved' ? 'Evidence verified.' : 'Verification request rejected.' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([api.admin.overview(), api.admin.subscriptionRequests()]).then(([overview, subscriptions]) => {
      if (active) {
        setData(overview)
        setSubscriptionRequests(subscriptions.requests || [])
        setPrototypeSubscriptions(subscriptions.prototypeSubscriptions || [])
      }
    }).catch((error) => {
      if (active) setStatus({ type: 'error', message: error.message })
    })
    return () => { active = false }
  }, [])

  if (!data) return <main className="ecosystem-page"><p className="dashboard-status">{status.message || 'Loading admin overview…'}</p></main>

  const normalizedQuery = query.trim().toLowerCase()
  const users = data.users.filter((account) => !normalizedQuery || `${account.displayName} ${account.email} ${account.role}`.toLowerCase().includes(normalizedQuery))

  return (
    <main className="ecosystem-page admin-workspace" aria-label="Administration dashboard">
      <header className="ecosystem-toolbar"><div><p className="block-kicker">CREDENZA / ADMINISTRATION</p><h1>System overview<span className="bio-period">.</span></h1></div><div className="ecosystem-actions"><button type="button" onClick={onLogout}>Log out</button></div></header>
      {status.message && <p className={`dashboard-status ${status.type}`}>{status.message}</p>}

      <nav className="workspace-section-nav admin-section-nav" aria-label="Administration sections"><a href="#admin-overview">Overview</a><a href="#admin-accounts">Accounts</a><a href="#admin-subscriptions">Subscriptions</a><a href="#admin-verifications">Verifications</a></nav>

      <section id="admin-overview" className="admin-metrics" aria-label="Platform totals">
        <article><span>Accounts</span><strong>{data.overview.userCount}</strong></article>
        <article><span>Projects</span><strong>{data.overview.projectCount}</strong></article>
        <article><span>Skills</span><strong>{data.overview.skillCount}</strong></article>
        <article><span>Verification requests</span><strong>{data.overview.requestCount}</strong></article>
        <article><span>Audit events</span><strong>{data.overview.auditCount}</strong></article>
      </section>

      <section id="admin-accounts" className="admin-section">
        <div className="admin-section-heading"><div><p className="block-kicker">01 / ACCOUNTS</p><h2>Registered users</h2></div><label>Search accounts<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, or role" /></label></div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th><th>Created</th></tr></thead><tbody>{users.map((account) => <tr key={account.id}><td><strong>{account.displayName || 'Unnamed account'}</strong></td><td>{account.email}</td><td><select className="admin-role-select" value={account.role} onChange={(event) => changeRole(account, event.target.value)}><option value="user">user</option><option value="student">student</option><option value="applicant">applicant</option><option value="mentor">mentor</option><option value="university">university</option><option value="recruiter">recruiter</option><option value="admin">admin</option></select></td><td><span className={`account-status ${account.archivedAt ? 'archived' : account.active ? 'active' : 'suspended'}`}>{account.archivedAt ? 'archived' : account.active ? 'active' : 'suspended'}</span></td><td><div className="admin-account-actions">{account.active ? <button type="button" onClick={() => changeStatus(account, 'suspend')}>Suspend</button> : <button type="button" onClick={() => changeStatus(account, 'restore')}>Restore</button>}<button type="button" onClick={() => changeStatus(account, 'archive')}>Archive</button><button type="button" className="danger" onClick={() => deleteAccount(account)}>Delete</button></div></td><td>{new Date(account.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{users.length === 0 && <p className="ecosystem-empty">No accounts match this search.</p>}</div>
      </section>

      <section id="admin-subscriptions" className="admin-section">
        <div className="admin-section-heading"><div><p className="block-kicker">02 / SUBSCRIPTIONS</p><h2>Plan requests</h2></div><p>Approve only after confirming payment outside Credenza.</p></div>
        {subscriptionRequests.length === 0 ? <p className="ecosystem-empty">No subscription requests are waiting for review.</p> : <div className="admin-request-grid">{subscriptionRequests.map((item) => <article className="admin-request-card" key={item.id}><div><span className="verification-badge pending">Pending</span><p className="block-kicker">{item.audience} / {item.role}</p></div><h3>{item.planName}</h3><p>{item.displayName} · {item.email}</p><p>{item.organizationName || 'Individual plan'}</p><small>{item.amountMinor === null ? 'Negotiable' : item.amountMinor === 0 ? 'Free' : `₱${(item.amountMinor / 100).toLocaleString('en-PH')}/${item.billingInterval === 'monthly' ? 'month' : 'year'}`}</small><div className="admin-account-actions"><button type="button" onClick={() => reviewSubscription(item, 'rejected')}>Reject</button><button type="button" onClick={() => reviewSubscription(item, 'approved')}>Confirm and activate</button></div></article>)}</div>}
      </section>

      <section className="admin-section">
        <div className="admin-section-heading"><div><p className="block-kicker">PROTOTYPE / CREDENZA VERIFIED</p><h2>Time-limited subscriptions</h2></div><p>No payment is collected; access expires automatically.</p></div>
        {prototypeSubscriptions.length === 0 ? <p className="ecosystem-empty">No prototype subscriptions yet.</p> : <div className="admin-request-grid">{prototypeSubscriptions.map((item) => {
          const active = item.status === 'active' && new Date(item.periodEnd) > new Date()
          return <article className="admin-request-card" key={item.id}><div><span className={`account-status ${active ? 'active' : 'archived'}`}>{active ? 'active' : 'expired'}</span><p className="block-kicker">{item.role} / PROTOTYPE</p></div><h3>{item.planName}</h3><p>{item.displayName} · {item.email}</p><p>Started {new Date(item.periodStart).toLocaleDateString()}</p><small>{active ? 'Expires' : 'Expired'} {new Date(item.periodEnd).toLocaleString()}</small></article>
        })}</div>}
      </section>

      <section id="admin-verifications" className="admin-section">
        <div className="admin-section-heading"><div><p className="block-kicker">04 / VERIFICATIONS</p><h2>Independent applicant queue</h2></div></div>
        {data.requests.filter((item) => item.review_channel === 'admin').length === 0 ? <p className="ecosystem-empty">No independent verification requests are waiting for review.</p> : <div className="admin-request-grid">{data.requests.filter((item) => item.review_channel === 'admin' && item.status === 'pending').map((item) => <article className="admin-request-card" key={item.id}><div><span className={`verification-badge ${item.status}`}>{item.status}</span><p className="block-kicker">{item.user_name}</p></div><h3>{item.project_title || item.certification_title || 'Evidence'}</h3><p>{item.review_notes || 'Independent applicant submission'}</p><small>Requested {new Date(item.requested_at).toLocaleString()}</small><div className="admin-account-actions"><button type="button" onClick={() => reviewVerification(item, 'rejected')}>Reject</button><button type="button" onClick={() => reviewVerification(item, 'approved')}>Verify evidence</button></div></article>)}</div>}
      </section>
    </main>
  )
}
