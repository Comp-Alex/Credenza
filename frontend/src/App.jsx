import { useEffect, useRef, useState } from 'react'
import { api } from './api/client.js'
import AuthDialog from './components/AuthDialog.jsx'
import CursorFollower from './components/CursorFollower.jsx'
import { ContactForm } from './components/PortfolioBlocks.jsx'
import UserDashboard from './components/UserDashboard.jsx'
import EcosystemWorkspace from './components/EcosystemWorkspace.jsx'
import AdminWorkspace from './components/AdminWorkspace.jsx'
import PublicPortfolio from './components/PublicPortfolio.jsx'
import './App.css'
import './components/Workspace.css'

const navigation = [
  { label: 'About', href: '#about', icon: 'about' },
  { label: 'Universities', href: '#universities', icon: 'location' },
  { label: 'Recruiters', href: '#recruiters', icon: 'projects' },
  { label: 'Pricing', href: '#pricing', icon: 'skills' },
  { label: 'Contact', href: '#contact', icon: 'contact' },
]

const skills = [
  { id: 'name', label: 'NAME A SKILL', detail: 'Choose the strengths that matter for your next opportunity.' },
  { id: 'level', label: 'SET A LEVEL', detail: 'Add proficiency when it helps people understand your experience.' },
  { id: 'order', label: 'SET THE ORDER', detail: 'Bring the most relevant skills to the front.' },
  { id: 'context', label: 'ADD CONTEXT', detail: 'Connect skills to projects that show how you use them.' },
]

function Icon({ name, className = '' }) {
  const paths = {
    about: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.5-3.6 3-5.5 7-5.5s6.5 1.9 7 5.5" /></>,
    projects: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    skills: <><path d="m12 3 1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></>,
    contact: <><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></>,
    arrow: <path d="M5 12h14m-7-7 7 7-7 7" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.2" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  }

  return <svg className={`icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function Brand({ footer = false }) {
  return <a className={`wordmark${footer ? ' footer-wordmark' : ''}`} href="#top" aria-label="Credenza home"><img className="brand-logo" src="/credenza-logo.svg" alt="" /></a>
}

function SiteHeader({ user, dashboardMode, onAuthRequest, onDashboard, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="site-header">
      <Brand />
      <button className="menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} aria-controls="primary-navigation" onClick={() => setMenuOpen((open) => !open)}>
        <Icon name="menu" className="menu-open" /><Icon name="close" className="menu-close" />
      </button>
      <nav className={`primary-navigation${menuOpen ? ' is-open' : ''}`} id="primary-navigation" aria-label="Main navigation">
        {navigation.map(({ label, href, icon }) => <a key={href} href={href} onClick={() => setMenuOpen(false)}><Icon name={icon} /><span>{label}</span></a>)}
        <div className="mobile-auth-actions">
          {user ? <><button type="button" onClick={() => { onDashboard(); setMenuOpen(false) }}>{dashboardMode ? 'Public page' : 'Dashboard'}</button><button type="button" onClick={() => { onLogout(); setMenuOpen(false) }}>Log out</button></> : <><button type="button" onClick={() => { onAuthRequest('login'); setMenuOpen(false) }}>Log in</button><button type="button" onClick={() => { onAuthRequest('register'); setMenuOpen(false) }}>Create profile</button></>}
        </div>
      </nav>
      <div className="header-actions">
        {user ? <><button className="header-login" type="button" onClick={onDashboard}>{dashboardMode ? 'Public page' : 'Dashboard'}</button><button className="header-cta" type="button" onClick={onLogout}>Log out</button></> : <><button className="header-login" type="button" onClick={() => onAuthRequest('login')}>Log in</button><button className="header-cta" type="button" onClick={() => onAuthRequest('register')}>Create profile <Icon name="arrow" /></button></>}
      </div>
    </header>
  )
}

function Reveal({ children, className = '' }) {
  const elementRef = useRef(null)

  useEffect(() => {
    const element = elementRef.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      element?.classList.add('is-visible')
      return undefined
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.classList.add('is-visible')
        observer.disconnect()
      }
    }, { threshold: 0.12 })

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return <div ref={elementRef} className={`reveal ${className}`}>{children}</div>
}

function SectionHeading({ index, aside }) {
  return <div className="section-heading"><p className="section-index">{index}</p><span className="section-line" /><p className="section-aside">{aside}</p></div>
}

function TemplatePreview({ profile = null }) {
  const [flipped, setFlipped] = useState(false)
  const cardRef = useRef(null)

  function handlePointerMove(event) {
    if (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const card = cardRef.current
    if (!card) return
    const bounds = card.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    card.style.setProperty('--tilt-y', `${((x - 0.5) * 12).toFixed(2)}deg`)
    card.style.setProperty('--tilt-x', `${((0.5 - y) * 10).toFixed(2)}deg`)
  }

  const displayName = profile?.displayName?.trim() || ''
  const project = Array.isArray(profile?.projects) ? profile.projects.find((item) => item.title?.trim()) : null
  const skills = Array.isArray(profile?.skills) ? profile.skills.filter((item) => item.name?.trim()).slice(0, 3) : []
  const templateName = profile?.template?.name || profile?.templateName || 'Canvas'

  function resetTilt() {
    cardRef.current?.style.setProperty('--tilt-y', '0deg')
    cardRef.current?.style.setProperty('--tilt-x', '0deg')
  }

  return (
    <button ref={cardRef} className={`profile-card portfolio-spotlight${flipped ? ' is-flipped' : ''}`} type="button" aria-label={flipped ? 'Flip template preview back' : 'Flip template preview'} aria-pressed={flipped} onPointerMove={handlePointerMove} onPointerLeave={resetTilt} onClick={() => setFlipped((value) => !value)}>
      <span className="card-inner">
        <span className="card-face card-front">
          <span className="card-topline"><span>{`TEMPLATE / ${templateName.toUpperCase()}`}</span><span className="card-led" /></span>
          <span className="focus-art" aria-hidden="true"><span className="focus-orbit focus-orbit-one" /><span className="focus-orbit focus-orbit-two" /><span className="focus-core">01</span><span className="focus-node focus-node-one" /><span className="focus-node focus-node-two" /><span className="focus-node focus-node-three" /></span>
          <span className="card-name">{displayName ? <>{displayName}<br /><span>{project?.title?.trim() || 'Your work'}</span></> : <>Your story,<br />in focus.</>}</span><span className="card-role">{skills.length ? skills.map((skill) => skill.name).join(' · ') : 'BIO · PROJECTS · SKILLS'}</span>
          <span className="card-bottomline"><span>YOURS TO MAKE YOURS</span><span>↗</span></span>
        </span>
        <span className="card-face card-back">
          <span className="card-topline"><span>{templateName === 'Index' ? 'TEMPLATE / CANVAS' : 'TEMPLATE / INDEX'}</span><span>02 / 02</span></span>
          <span className="back-heading">{displayName ? <>{displayName}<br /><span>{project?.title?.trim() || 'Your work'}</span></> : <>Your work,<br />your way.</>}</span>
          <span className="back-copy">Choose a layout, then arrange the sections that tell your story.</span>
          <span className="back-skills"><span>BIO</span><span>PROJECTS</span><span>SKILLS</span></span>
          <span className="card-bottomline"><span>CHOOSE YOUR LAYOUT</span><span>↻</span></span>
        </span>
      </span>
    </button>
  )
}

function HeroSection({ onCreatePortfolio, profile }) {
  const visualRef = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    function updateDepth() {
      const visual = visualRef.current
      if (!visual) return
      const bounds = visual.getBoundingClientRect()
      const progress = Math.max(-0.5, Math.min(1, 1 - bounds.top / window.innerHeight))
      visual.style.setProperty('--hero-depth', `${(progress * -18).toFixed(2)}px`)
    }

    updateDepth()
    window.addEventListener('scroll', updateDepth, { passive: true })
    window.addEventListener('resize', updateDepth)
    return () => {
      window.removeEventListener('scroll', updateDepth)
      window.removeEventListener('resize', updateDepth)
    }
  }, [])

  return (
    <section className="hero page-grid" aria-labelledby="hero-title">
      <Reveal className="hero-copy">
        <p className="eyebrow"><span className="status-light" />A PORTFOLIO, WITH A PULSE</p>
        <h1 id="hero-title">Show the work.<br /><span>Shape what’s next.</span></h1>
        <p className="hero-description">A portfolio platform for students, graduates, and early-career professionals. Bring your skills, projects, and experience together in one polished, credible place.</p>
        <div className="hero-actions"><button className="button button-primary" type="button" onClick={onCreatePortfolio}>Create portfolio <Icon name="arrow" /></button><a className="text-link" href="#projects">Explore portfolios <span>↓</span></a></div>
        <div className="hero-note"><span className="note-rule" />YOUR SKILLS · YOUR STORIES · YOUR WAY</div>
      </Reveal>
      <Reveal className="hero-visual"><div ref={visualRef} className="hero-depth"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><TemplatePreview profile={profile} /><span className="visual-caption"><span className="caption-dot" />Start with a layout. Make it yours.</span><span className="visual-index">FIG. 01 — TEMPLATE PREVIEW</span></div></Reveal>
      <a className="scroll-cue" href="#about" aria-label="Scroll to about section"><span />SCROLL TO EXPLORE</a>
    </section>
  )
}

function AboutSection() {
  return (
    <section className="intro-section section-shell" id="about" aria-labelledby="about-title">
      <SectionHeading index="01 / ABOUT" aside="A good story starts somewhere" />
      <div className="about-layout">
        <Reveal><h2 id="about-title">Present your work.<br /><span>Open new doors.</span></h2></Reveal>
        <Reveal className="about-copy"><p className="large-copy">A more considered way to present what you can do.</p><p>Inspired by the Italian word for a sideboard, Credenza gives students, graduates, and early-career professionals a place to arrange their skills, projects, and experience with care, and connect education to industry.</p><div className="about-meta"><span><Icon name="location" />YOUR CORNER OF THE WORLD</span><span><Icon name="sun" />OPEN TO NEW IDEAS</span></div></Reveal>
      </div>
    </section>
  )
}

const projects = [
  { type: '01 — INTRODUCTION', title: 'A bio that sounds like you', summary: 'Share your direction, background, and the details you want people to remember.', tags: ['Bio', 'Headline'], art: 'orbit', alt: 'Abstract portfolio introduction layout' },
  { type: '02 — SELECTED WORK', title: 'Projects with context', summary: 'Give each piece of work a title, a short explanation, and links or images.', tags: ['Projects', 'Links'], art: 'garden', alt: 'Abstract grid for organizing portfolio projects' },
  { type: '03 — YOUR STRENGTHS', title: 'Skills, at a glance', summary: 'Choose the skills that fit your goals and decide how they appear.', tags: ['Skills', 'Proficiency'], art: 'signal', alt: 'Abstract skills section preview' },
  { type: '04 — NEXT STEPS', title: 'A way to connect', summary: 'Give visitors a clear, accessible way to start a conversation.', tags: ['Contact', 'Opportunities'], art: 'support', alt: 'Abstract contact section preview' },
]

function ProjectArt({ type, alt }) {
  return (
    <div className={`project-art art-${type}`} role="img" aria-label={alt}>
      {type === 'orbit' && <><span className="orbit-label">SIGNAL / 24</span><span className="art-core" /><span className="art-node node-a" /><span className="art-node node-b" /><span className="art-node node-c" /><span className="art-crosshair" /></>}
      {type === 'garden' && <><span className="garden-window"><i /><i /><i /><b /></span><span className="garden-stem" /><span className="garden-leaf leaf-one" /><span className="garden-leaf leaf-two" /><span className="garden-leaf leaf-three" /><span className="garden-label">GROW / 03</span></>}
      {type === 'signal' && <><span className="signal-window"><i /><i /><i /><b>YOUR<br />SKILLS<span>.</span></b><small>EDITABLE CONTENT BLOCK</small></span><span className="signal-sweep" /></>}
      {type === 'support' && <><span className="support-window"><small>CONTACT / NEXT STEP</small><b>SAY HELLO <i>↗</i></b><span><i /><i /><i /></span></span><span className="support-sweep" /></>}
    </div>
  )
}

function ProjectsSection() {
  return (
    <section className="projects-section section-shell" id="projects" aria-labelledby="projects-title">
      <SectionHeading index="02 / CONTENT BLOCKS" aside="Build the portfolio you need" />
      <Reveal className="projects-intro"><h2 id="projects-title">One story.<br /><span>Your structure.</span></h2><p>Start with the sections you need, then shape the order and detail around your field, experience, and next step.</p></Reveal>
      <div className="project-grid">{projects.map((project) => <Reveal key={project.title} className="project-card"><ProjectArt type={project.art} alt={project.alt} /><div className="project-details"><div><p className="project-type">{project.type}</p><h3>{project.title}</h3></div><span className="project-arrow" aria-hidden="true">↗</span><p className="project-summary">{project.summary}</p><div className="tag-row">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div></div></Reveal>)}</div>
    </section>
  )
}

function SkillsSection() {
  const [selectedSkill, setSelectedSkill] = useState(skills[0])

  return (
    <section className="skills-section section-shell" id="skills" aria-labelledby="skills-title">
      <SectionHeading index="03 / SKILLS" aside="Tools are only the beginning" />
      <div className="skills-layout">
        <Reveal className="skills-copy"><h2 id="skills-title">A toolkit<br />that keeps <span>growing.</span></h2><p>Pick a strength. See how it shows up in the work.</p></Reveal>
        <Reveal className="skills-console">
          <div className="console-head"><span><span className="console-light" />SKILLS.EXE</span><span>SELECT TO INSPECT</span></div>
          <div className="skill-list" role="group" aria-label="Choose a skill">{skills.map((skill, index) => <button key={skill.id} data-skill={skill.id} className={`skill-key${selectedSkill.id === skill.id ? ' is-selected' : ''}`} type="button" aria-pressed={selectedSkill.id === skill.id} onClick={() => setSelectedSkill(skill)}>{skill.label}<span>0{index + 1}</span></button>)}</div>
          <div className="skill-output" aria-live="polite"><span className="output-prompt">&gt;</span><p>{selectedSkill.detail}<span className="cursor">_</span></p></div>
        </Reveal>
      </div>
    </section>
  )
}

function UniversitySection() {
  return (
    <section className="audience-section section-shell" id="universities" aria-labelledby="universities-title">
      <SectionHeading index="04 / UNIVERSITIES" aside="Credentials with institutional confidence" />
      <Reveal className="audience-layout">
          <div><p className="eyebrow"><span className="status-light" />UNIVERSITY VERIFICATION / BUILT FOR ACADEMIC ECOSYSTEMS</p><h2 id="universities-title">Turn student potential into <span>verified proof.</span></h2></div>
        <div className="audience-points"><article><span>01</span><h3>Review submissions</h3><p>Mentors and universities can evaluate project evidence in one focused workflow.</p></article><article><span>02</span><h3>Issue credentials</h3><p>Publish institution-backed badges that carry date, reviewer, and linked evidence.</p></article><article><span>03</span><h3>Measure outcomes</h3><p>Track participation, verification activity, and student employability signals.</p></article></div>
      </Reveal>
    </section>
  )
}

function RecruiterSection() {
  return (
    <section className="audience-section recruiter-section section-shell" id="recruiters" aria-labelledby="recruiters-title">
      <SectionHeading index="05 / RECRUITERS" aside="Find talent with evidence" />
      <Reveal className="audience-layout">
        <div><p className="eyebrow"><span className="status-light" />COMING SOON / A CLEARER VIEW OF CANDIDATES</p><h2 id="recruiters-title">Hire for capability, <span>not claims.</span></h2></div>
        <div className="audience-points"><article><span>01</span><h3>Search by proof</h3><p>Filter candidates by school, course, skills, certifications, and verification status.</p></article><article><span>02</span><h3>Compare portfolios</h3><p>Review verified projects and supporting evidence side by side.</p></article><article><span>03</span><h3>Save and contact</h3><p>Build a shortlist and move qualified candidates forward with confidence.</p></article></div>
      </Reveal>
    </section>
  )
}

const fallbackPlans = [
  { code: 'free-portfolio', audience: 'individual', name: 'Free Portfolio', billingInterval: 'none', amountMinor: 0, currency: 'PHP', availableForSignup: true, features: ['Portfolio creation and public URL', 'Profile, skills, projects, and certification uploads', 'Canvas and Index templates'] },
  { code: 'credenza-verified-monthly', audience: 'individual', name: 'Credenza Verified', billingInterval: 'monthly', amountMinor: 9900, currency: 'PHP', availableForSignup: true, features: ['Project and certification verification', 'Admin review, feedback, and history', 'Credenza Verified badge and recruiter priority'] },
  { code: 'credenza-verified-annual', audience: 'individual', name: 'Credenza Verified', billingInterval: 'annual', amountMinor: 99900, currency: 'PHP', availableForSignup: true, features: ['Project and certification verification', 'Admin review, feedback, and history', 'Credenza Verified badge and recruiter priority'] },
  { code: 'university-starter', audience: 'university', name: 'Starter', billingInterval: 'annual', amountMinor: 2500000, currency: 'PHP', availableForSignup: true, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'university-professional', audience: 'university', name: 'Professional', billingInterval: 'annual', amountMinor: 5000000, currency: 'PHP', availableForSignup: true, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'university-enterprise', audience: 'university', name: 'Enterprise', billingInterval: 'negotiable', amountMinor: null, currency: 'PHP', availableForSignup: true, features: ['Institution verification dashboard', 'Student verification queue', 'University reviewer accounts', 'Verified institution badge', 'Project and certification review tools', 'Verification analytics', 'Student employability reports'] },
  { code: 'recruiter-basic', audience: 'recruiter', name: 'Basic Recruiter', billingInterval: 'annual', amountMinor: 1500000, currency: 'PHP', availableForSignup: false, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
  { code: 'recruiter-professional', audience: 'recruiter', name: 'Professional Recruiter', billingInterval: 'annual', amountMinor: 3500000, currency: 'PHP', availableForSignup: false, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
  { code: 'recruiter-enterprise', audience: 'recruiter', name: 'Enterprise Recruiter', billingInterval: 'negotiable', amountMinor: null, currency: 'PHP', availableForSignup: false, features: ['Candidate search', 'Skill and verification filters', 'Save candidates', 'Candidate comparison tools', 'Verified project visibility', 'Recruiter analytics', 'Talent pipeline management'] },
]

function PricingSection({ onCreatePortfolio }) {
  const [audience, setAudience] = useState('individual')
  const [plans, setPlans] = useState(fallbackPlans)

  useEffect(() => {
    let active = true
    api.subscriptions.plans().then((result) => {
      if (active && result.plans?.length) setPlans(result.plans)
    }).catch(() => {})
    return () => { active = false }
  }, [])

  const visiblePlans = plans.filter((plan) => plan.audience === audience)
  const audienceOptions = [
    { id: 'individual', label: 'Individuals' },
    { id: 'university', label: 'Universities' },
    { id: 'recruiter', label: 'Recruiters' },
  ]
  const heading = audience === 'individual' ? 'Free portfolio. Optional verification.' : audience === 'university' ? 'University plans are open for requests.' : 'Recruiter plans are coming soon.'

  function formattedPrice(plan) {
    if (plan.amountMinor === null) return 'Negotiable'
    if (plan.amountMinor === 0) return 'Free'
    return `₱${(plan.amountMinor / 100).toLocaleString('en-PH')}`
  }

  function billingLabel(plan) {
    if (plan.billingInterval === 'monthly') return '/ month'
    if (plan.billingInterval === 'annual') return '/ year'
    return plan.billingInterval === 'none' ? 'forever' : 'annual agreement'
  }

  return (
    <section className="pricing-section section-shell" id="pricing" aria-labelledby="pricing-title">
      <SectionHeading index="06 / PRICING" aside="Credibility is the premium service" />
      <Reveal className="pricing-heading"><h2 id="pricing-title">{heading}</h2><p>{audience === 'individual' ? 'Every portfolio is free to create and share. Credenza Verified is available for independent applicants.' : audience === 'university' ? 'University administrators can request a plan. Requests are reviewed by Credenza before activation.' : 'Recruiter subscriptions are still in development.'}</p></Reveal>
      <div className="pricing-audiences" role="tablist" aria-label="Subscription audience">{audienceOptions.map((option) => <button key={option.id} type="button" role="tab" aria-selected={audience === option.id} className={audience === option.id ? 'is-selected' : ''} onClick={() => setAudience(option.id)}>{option.label}</button>)}</div>
      <div className={`pricing-grid pricing-grid--${audience}`}>{visiblePlans.map((plan) => <Reveal className={`pricing-card pricing-card--${audience}`} key={plan.code}>{!plan.availableForSignup && <p className="plan-availability">Coming soon</p>}<p className="plan-name">{plan.name}</p><p className="plan-price">{formattedPrice(plan)}<span>{billingLabel(plan)}</span></p><p className="plan-detail">{plan.audience === 'individual' && plan.amountMinor === 0 ? 'Build and share a complete portfolio at no cost. Verification is not included.' : plan.audience === 'individual' ? 'For independent applicants not covered by a partner university.' : plan.audience === 'university' ? 'Institution verification, reviewer accounts, and sponsored student access.' : 'Planned recruiter access to candidate search and verified evidence.'}</p><ul>{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>{plan.audience === 'individual' ? <button className="button button-primary" type="button" onClick={onCreatePortfolio}>{plan.amountMinor === 0 ? 'Create free portfolio' : 'Request activation'}<Icon name="arrow" /></button> : plan.audience === 'university' && plan.availableForSignup ? <a className="button button-primary pricing-contact" href="mailto:2320633@ub.edu.ph?subject=University%20plan%20request">Request a plan<Icon name="arrow" /></a> : <button className="button pricing-contact" type="button" disabled>{plan.availableForSignup ? 'Contact Credenza' : 'Coming soon'}</button>}</Reveal>)}</div>
      {audience === 'university' && <p className="pricing-process">University accounts are provisioned and approved by Credenza administrators after plan review. Enrolled students receive access at no extra cost.</p>}
    </section>
  )
}

function ContactSection() {
  return (
    <section className="contact-section section-shell" id="contact" aria-labelledby="contact-title">
      <SectionHeading index="07 / CONTACT" aside="The next chapter is unwritten" />
      <Reveal className="contact-content"><p className="eyebrow"><span className="status-light" />ROOM FOR ONE MORE GOOD IDEA</p><h2 id="contact-title">Let’s make<br /><span>something matter.</span></h2><p className="contact-note">No pitch deck required. Reach us at <a href="mailto:2320633@ub.edu.ph">2320633@ub.edu.ph</a>.</p></Reveal>
      <ContactForm sectionId={null} kicker="" />
      <div className="contact-footer"><Brand footer /><span>SHOWCASE YOUR SKILLS. BUILD YOUR FUTURE.</span><span>© 2026 CREDENZA</span></div>
    </section>
  )
}

function MotionTicker() {
  const items = ['VERIFIED PROJECTS', 'REAL SKILLS', 'INSTITUTION BACKED', 'PORTFOLIO PROOF']
  return (
    <div className="motion-ticker" aria-label="Credenza credentials">
      <div className="ticker-track">{[...items, ...items].map((item, index) => <span key={`${item}-${index}`}><i />{item}</span>)}</div>
    </div>
  )
}

function RouteLoader({ label = 'Loading Credenza' }) {
  return <div className="route-loader" role="status" aria-live="polite"><div className="route-loader-mark"><span>C</span></div><p>{label}</p><span className="route-loader-line" /></div>
}

function App() {
  const [authMode, setAuthMode] = useState(null)
  const [session, setSession] = useState(null)
  const [siteMessage, setSiteMessage] = useState('')
  const [sessionLoading, setSessionLoading] = useState(true)
  const portfolioMatch = window.location.pathname.match(/^\/portfolio\/([0-9a-f-]{36})$/i)
  const publicPortfolioId = portfolioMatch?.[1] || null

  useEffect(() => {
    const magneticTargets = [...document.querySelectorAll('.button-primary, .header-cta')]

    function moveControl(event) {
      if (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const bounds = event.currentTarget.getBoundingClientRect()
      const x = event.clientX - bounds.left - bounds.width / 2
      const y = event.clientY - bounds.top - bounds.height / 2
      event.currentTarget.style.transform = `translate(${(x * 0.14).toFixed(2)}px, ${(y * 0.16).toFixed(2)}px)`
    }

    function resetControl(event) {
      event.currentTarget.style.transform = ''
    }

    magneticTargets.forEach((target) => {
      target.addEventListener('pointermove', moveControl)
      target.addEventListener('pointerleave', resetControl)
    })

    const sections = [...document.querySelectorAll('main section[id]')]
    const links = [...document.querySelectorAll('.primary-navigation a[href^="#"]')]
    const sectionObserver = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (!visible) return
      links.forEach((link) => link.classList.toggle('is-active', link.getAttribute('href') === `#${visible.target.id}`))
    }, { rootMargin: '-20% 0px -55%', threshold: [0.05, 0.25, 0.5] })
    sections.forEach((section) => sectionObserver.observe(section))

    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0
      document.documentElement.style.setProperty('--scroll-progress', `${progress}%`)
    }
    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })
    window.addEventListener('resize', updateProgress)
    return () => {
      magneticTargets.forEach((target) => {
        target.removeEventListener('pointermove', moveControl)
        target.removeEventListener('pointerleave', resetControl)
      })
      sectionObserver.disconnect()
      window.removeEventListener('scroll', updateProgress)
      window.removeEventListener('resize', updateProgress)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.auth.session().then((currentSession) => {
      if (active && currentSession?.user) {
        setSession(currentSession)
      }
    }).catch(() => {}).finally(() => {
      if (active) setSessionLoading(false)
    })
    return () => { active = false }
  }, [])

  function handleAuthenticated(authSession) {
    setSession(authSession)
    setAuthMode(null)
  }

  function openOwnPortfolio() {
    if (session?.user?.id) window.location.assign(`/portfolio/${session.user.id}`)
  }

  function openPublicPage() {
    if (window.location.pathname.startsWith('/portfolio/')) window.history.pushState({}, '', '/')
  }

  async function handleLogout() {
    try {
      await api.auth.logout()
      setSession(null)
      setSiteMessage('You are signed out.')
    } catch (error) {
      setSiteMessage(error.message)
    }
  }

  if (sessionLoading && !publicPortfolioId) {
    return <RouteLoader label="Restoring your workspace" />
  }

  if (publicPortfolioId) {
    return <PublicPortfolio userId={publicPortfolioId} />
  }

  return (
    <>
      <div className="site-intro" aria-hidden="true"><span>C</span><p>CREDENZA</p></div>
      <div className="scroll-progress" aria-hidden="true" />
      <CursorFollower />
      {!session?.user && <SiteHeader user={null} dashboardMode={false} onAuthRequest={setAuthMode} onDashboard={() => {}} onLogout={handleLogout} />}
      {siteMessage && <p className="site-notice" role="status" aria-live="polite">{siteMessage}</p>}
      {session?.user ? (session.user.role === 'admin' ? <AdminWorkspace key={session.user.id} user={session.user} onLogout={handleLogout} /> : ["mentor", "university", "recruiter"].includes(session.user.role) ? <EcosystemWorkspace key={session.user.id} user={session.user} onBack={openPublicPage} onLogout={handleLogout} /> : <UserDashboard key={session.user.id} user={session.user} initialProfile={session.profile} onBack={openOwnPortfolio} onLogout={handleLogout} />) : (
        <main id="top">
          <HeroSection onCreatePortfolio={() => setAuthMode('register')} profile={session?.profile} />
          <MotionTicker />
          <AboutSection />
          <ProjectsSection />
          <SkillsSection />
          <UniversitySection />
          <RecruiterSection />
          <PricingSection onCreatePortfolio={() => setAuthMode('register')} />
          <ContactSection />
        </main>
      )}
      {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode(null)} onAuthenticated={handleAuthenticated} />}
    </>
  )
}

export default App
