'use client'

import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, ArrowUpRight, BarChart3, Check, CheckCircle2, Layers3, Mail, Radar, Users } from 'lucide-react'
import styles from './home-page.module.css'

const capabilities = [
  { icon: Radar, label: 'DISCOVER', title: 'Start with the right market.', description: 'Describe your product or service and target location. Dara suggests relevant industries and categories, then helps you find businesses worth approaching.', detail: 'Industry suggestions + business search' },
  { icon: Layers3, label: 'ORGANIZE', title: 'Build a pipeline you can trust.', description: 'Review business websites and public contact details with their source links. Save the prospects you want, with notes and a clear stage for each opportunity.', detail: 'Prospects / leads / clients' },
  { icon: Users, label: 'COORDINATE', title: 'Give your team direction.', description: 'Assign teammates to industries, distribute prospects, and record outreach and follow-ups. Keep today?s activity separate from your complete prospect history.', detail: 'Shared prospects + daily outreach' },
  { icon: BarChart3, label: 'UNDERSTAND', title: 'See which markets respond.', description: 'Compare prospects and client wins by industry and category. Use charts and team activity to decide where to focus your next sales effort.', detail: 'Industry analytics + team visibility' },
]
const steps = [
  { number: '01', title: 'Tell Dara what you sell.', text: 'Enter your product or service and the location you want to reach. Choose a suggested industry or one you have already saved.' },
  { number: '02', title: 'Discover. Review. Save.', text: 'Narrow the search with categories, keywords, business size, and contact preferences. Check the sources and add relevant businesses to your prospects.' },
  { number: '03', title: 'Work the opportunity.', text: 'Keep prospects unassigned or give them to a teammate. Log outreach, move conversations through the pipeline, and see where clients come from.' },
]
const questions = [
  { question: 'What does Dara actually do?', answer: 'Dara is an AI prospecting and sales team workspace. It helps you choose target industries, discover businesses in a location, review publicly sourced contact information, save prospects, record outreach, and track progress from prospect to client.' },
  { question: 'Can I use Dara without a sales team?', answer: 'Yes. You can research businesses and save prospects as unassigned. When you have active teammates, you can choose an assignee while saving new prospects.' },
  { question: 'Will every business have an email and phone number?', answer: 'Contact availability varies. Dara can surface general business emails and main phone numbers published on official business pages, with source links for review. You can also search for businesses without requiring contact details.' },
  { question: 'Does Dara send messages or close deals for me?', answer: 'Your team handles the conversations. Dara helps with research, prospect organization, outreach records, and pipeline visibility; it does not guarantee a response or a sale.' },
  { question: 'What can I learn from the analytics?', answer: 'You can compare current prospects, prospects, and client wins across your industries and categories, and review team activity. This helps you see which niches deserve more attention and where opportunities need a follow-up.' },
]
export default function LandingPage() {
  return <main className={styles.landingPage}>
    <a href="#main-content" className={styles.skipLink}>Skip to content</a>
    <section id="main-content" className={styles.photoHero} aria-label="Find your next customer with Dara">
      <Image src="/dara-hero-office.png" alt="A smiling professional working at her desk in a modern office" fill preload sizes="100vw" className={styles.heroPhoto} />
      <div className={styles.photoShade} aria-hidden="true" />
      <header className={styles.floatingNav}>
        <Link href="/" className={styles.heroBrand} aria-label="Dara home">Dara<span>.</span></Link>
        <nav className={styles.heroNavLinks} aria-label="Main navigation"><a href="#product">Features</a><a href="#how-it-works">How it works</a><a href="#why-dara">Why Dara</a><Link href="/pricing">Pricing</Link><a href="#faq">FAQs</a></nav>
        <div className={styles.heroNavActions}><Link href="/sign-in" className={styles.heroSignIn}>Sign in</Link><Link href="/sign-up" className={styles.yellowNavButton}>Get started<ArrowUpRight size={14} /></Link></div>
        <details className={styles.heroMobileMenu}><summary aria-label="Open navigation"><span /><span /><span /></summary><nav aria-label="Mobile navigation"><a href="#product">Features</a><a href="#how-it-works">How it works</a><a href="#why-dara">Why Dara</a><Link href="/pricing">Pricing</Link><a href="#faq">FAQs</a><Link href="/sign-in">Sign in</Link></nav></details>
      </header>
      <div className={styles.photoHeroContent}>
        <span className={styles.heroTag}><span />AI-powered prospecting</span>
        <h1>Find the right businesses.<br />Grow your next opportunity.</h1>
        <p>Discover potential customers, connect with the right people, and keep your sales moving. From the first search to your next client, do it all with Dara.</p>
        <div className={styles.photoHeroActions}><Link href="/sign-up" className={styles.yellowHeroButton}>Get started<ArrowUpRight size={17} /></Link><a href="#how-it-works" className={styles.heroHowButton}>How it works<ArrowRight size={16} /></a></div>
      </div>
      <div className={styles.photoHeroBottom}>
        <div className={styles.heroHighlights}><span><Radar size={18} />Discover businesses</span><span><Mail size={18} />Automate outreach</span><span><Users size={18} />Work as a team</span></div>
        <a href="#product" className={styles.heroNote}><span className={styles.heroNoteIcon}><Radar size={22} /></span><strong>Your next client starts here.</strong><span>Find. Connect. Follow through.</span><ArrowUpRight size={17} className={styles.heroNoteArrow} /></a>
      </div>
    </section>

    <div className={styles.journeyBand}><div className={styles.journeyInner}><p>FROM OPPORTUNITY<br /><strong>TO A CLEAR NEXT STEP.</strong></p><div>{['Discover businesses','Save your prospects','Record outreach','Track client wins'].map((item,index) => <span key={item}>{index > 0 && <ArrowRight size={15} aria-hidden="true" />}<span>{item}</span></span>)}</div></div></div>

    <section id="product" className={styles.section}><div className={styles.sectionHeading}><div><p className={styles.eyebrow}>A WORKSPACE THAT CONNECTS THE WORK</p><h2>From &ldquo;who should we target?&rdquo;<br />to &ldquo;what happens next?&rdquo;</h2></div><p>Finding a business is only the start. Dara connects prospect research, prospect records, team activity, and results so the next step stays clear.</p></div><div className={styles.featureGrid}>{capabilities.map(({ icon: Icon, label, title, description, detail }) => <article className={styles.featureCard} key={label}><div className={styles.featureTop}><span className={styles.featureIcon}><Icon size={22} /></span><span>{label}</span></div><h3>{title}</h3><p>{description}</p><div className={styles.featureDetail}><Check size={14} />{detail}</div></article>)}</div></section>

    <section id="why-dara" className={styles.darkSection}><div className={styles.darkInner}><div className={styles.darkHeading}><p className={styles.eyebrow}>WHY IT MATTERS FOR YOUR BUSINESS</p><h2>A prospect list isn&apos;t a sales process.<br /><span>Give it direction.</span></h2><p>When research lives in one place, outreach in another, and results in someone&apos;s head, opportunities become hard to follow. Dara puts the work in view so you can act on it.</p></div><div className={styles.benefitGrid}>{[
      { number: '01', title: 'Spend less time starting from scratch.', text: 'Use a focused industry and location search to build a relevant prospect list, instead of asking every salesperson to repeat the same research.' },
      { number: '02', title: 'Keep ownership and context clear.', text: 'Save business details, source links, notes, and outreach history together. See who is handling a prospect and which ones are still unassigned.' },
      { number: '03', title: 'Put your effort where it matters.', text: 'Compare industry and category results. See which conversations are turning into prospects and clients before deciding where to focus next.' },
    ].map((item) => <article key={item.number}><span className={styles.benefitNumber}>{item.number}</span><h3>{item.title}</h3><p>{item.text}</p></article>)}</div></div></section>

    <section id="how-it-works" className={styles.section}><div className={styles.centerHeading}><p className={styles.eyebrow}>A SIMPLE WAY TO START</p><h2>Your next sales routine,<br />in three clear steps.</h2><p>One workflow for the owner setting the direction and the people having the conversations.</p></div><div className={styles.steps}>{steps.map((step) => <article key={step.number}><span className={styles.stepNumber}>{step.number}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div><div className={styles.workflowFootnote}><Users size={18} /><p><strong>Solo today, a team tomorrow.</strong> Save prospects without an assignee, then add teammates as your business grows.</p><Link href="/sign-up">Build your workspace<ArrowUpRight size={15} /></Link></div></section>

    <section className={styles.focusSection}><div className={styles.focusInner}><div><p className={styles.eyebrow}>LESS GUESSWORK. MORE CONTEXT.</p><h2>Know which niche<br />deserves your next call.</h2><p>One industry can contain very different opportunities. Group businesses into categories, assign your team a focus, and compare where prospects and client wins are coming from.</p><ul>{['Organize industries and their business categories','Compare prospects, prospects, and client wins','Review daily outreach and team progress'].map((item) => <li key={item}><CheckCircle2 size={17} />{item}</li>)}</ul></div><div className={styles.insightCard}><div className={styles.insightHeader}><span><BarChart3 size={19} />Industry insights</span><small>Sample data</small></div><h3>A clearer picture of your pipeline.</h3><p>Client wins by category</p>{[{ label:'Coworking spaces', count:7, width:88 },{ label:'Event venues', count:5, width:63 },{ label:'Retail businesses', count:3, width:38 }].map((item) => <div className={styles.insightRow} key={item.label}><div><span>{item.label}</span><strong>{item.count} clients</strong></div><div className={styles.insightTrack}><span style={{width:item.width+'%'}} /></div></div>)}<div className={styles.insightFooter}><span className={styles.eyebrowDot} />Illustrative figures. Your dashboard uses your saved pipeline.</div></div></div></section>

    <section id="faq" className={styles.faqSection}><div><p className={styles.eyebrow}>GOOD QUESTIONS</p><h2>A little more clarity.</h2><p>What to expect from your Dara workspace.</p></div><div className={styles.faqList}>{questions.map((item) => <details key={item.question}><summary>{item.question}<PlusIcon /></summary><p>{item.answer}</p></details>)}</div></section>

    <section className={styles.finalCta}><div><p className={styles.eyebrow}>YOUR NEXT OPPORTUNITY STARTS HERE</p><h2>Better prospects.<br />A clearer way forward.</h2><p>Bring your research, prospects, and sales team into one workspace. Start with what you sell. Build from there.</p></div><div><Link href="/sign-up" className={styles.primaryButton}>Get started with Dara<ArrowRight size={17} /></Link><span>No sales team required to start.</span></div></section>

    <footer id="footer" className={styles.footer}><div className={styles.footerTop}><div><Link href="/" className={styles.logo}><span className={styles.logoMark}><Radar size={21} /></span>Dara<span className={styles.logoDot}>.</span></Link><p>Find the right businesses.<br />Keep the next step in sight.</p></div><nav aria-label="Footer navigation"><a href="#product">Product</a><a href="#how-it-works">How it works</a><a href="#faq">FAQs</a><Link href="/sign-in">Log in<ArrowUpRight size={13} /></Link></nav></div><div className={styles.footerBottom}><span>&copy; {new Date().getFullYear()} Dara</span><span>Built for focused prospecting and connected teams.</span></div></footer>
  </main>
}

function PlusIcon() { return <span className={styles.faqIcon} aria-hidden="true">+</span> }
