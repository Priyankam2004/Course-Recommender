import { motion, useScroll, useTransform } from 'framer-motion'
import { useNavigate } from 'react-router-dom'

export default function LandingPage() {
  const navigate = useNavigate()
  const { scrollY } = useScroll()

  // Parallax layers
  const yBg1 = useTransform(scrollY, [0, 1000], [0, 150])
  const yBg2 = useTransform(scrollY, [0, 1000], [0, -100])
  const yBg3 = useTransform(scrollY, [0, 1000], [0, 200])

  return (
    <div className="dark min-h-screen bg-surface text-on-surface font-body selection:bg-primary/30 overflow-x-hidden">
      {/* TopNavBar */}
      <nav className="fixed top-0 w-full z-50 bg-surface-variant/40 backdrop-blur-xl border-b border-[#48474a]/10 shadow-[0_0_64px_rgba(186,158,255,0.08)]">
        <div className="flex justify-between items-center px-8 py-4 max-w-7xl mx-auto">
          <div className="text-2xl font-black text-on-surface tracking-tighter font-headline">RecMind</div>
          <div className="hidden md:flex items-center gap-8">
            <a className="text-primary font-bold font-headline tracking-tight transition-colors duration-300" href="#">Features</a>
            <a className="text-on-surface/70 font-headline font-bold tracking-tight hover:text-secondary transition-colors duration-300" href="#">Learning Path</a>
            <a className="text-on-surface/70 font-headline font-bold tracking-tight hover:text-secondary transition-colors duration-300" href="#">Community</a>
            <a className="text-on-surface/70 font-headline font-bold tracking-tight hover:text-secondary transition-colors duration-300" href="#">Pricing</a>
          </div>
          <button 
            onClick={() => navigate('/login')}
            className="bg-gradient-to-r from-primary-dim to-secondary-dim px-6 py-2.5 rounded-full text-on-primary-fixed font-bold active:scale-95 transition-all duration-200 hover:shadow-[0_0_24px_rgba(186,158,255,0.3)]"
          >
            Get Started
          </button>
        </div>
      </nav>

      <main className="relative">
        {/* Hero Section */}
        <section className="relative pt-40 pb-32 px-8 min-h-screen flex flex-col items-center justify-center overflow-hidden">
          {/* Background Elements */}
          <div className="absolute inset-0 z-0">
            <motion.div style={{ y: yBg1 }} className="absolute top-1/4 -left-20 w-96 h-96 bg-primary/10 blur-[120px] rounded-full"></motion.div>
            <motion.div style={{ y: yBg2 }} className="absolute bottom-1/4 -right-20 w-96 h-96 bg-secondary/10 blur-[120px] rounded-full"></motion.div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-20 pointer-events-none">
              <motion.div style={{ y: yBg3 }} className="grid grid-cols-6 gap-4 h-full w-full rotate-12 scale-150">
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 translate-y-20"></div>
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 -translate-y-10"></div>
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 translate-y-40"></div>
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 -translate-y-20"></div>
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 translate-y-10"></div>
                <div className="bg-surface-container-high/40 rounded-xl backdrop-blur-3xl ghost-border h-64 translate-y-32"></div>
              </motion.div>
            </div>
          </div>
          <div className="relative z-10 max-w-5xl mx-auto text-center">
            <motion.h1 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8 }}
              className="font-headline text-6xl md:text-8xl font-extrabold tracking-tighter leading-[0.9] mb-8 text-on-surface"
            >
              Navigate the <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">Noise</span>.<br/>Master the Skills.
            </motion.h1>
            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="font-body text-xl md:text-2xl text-on-surface-variant max-w-2xl mx-auto mb-12 leading-relaxed"
            >
              RecMind decodes your potential through the Ethereal Archive, generating ultra-personalized learning paths that evolve as you do.
            </motion.p>
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="flex flex-col md:flex-row items-center justify-center gap-6"
            >
              <button onClick={() => navigate('/register')} className="px-10 py-5 bg-gradient-to-r from-primary-dim to-secondary-dim text-on-primary-fixed rounded-full text-lg font-bold shadow-[0_0_32px_rgba(186,158,255,0.2)] hover:shadow-[0_0_48px_rgba(186,158,255,0.4)] transition-all">
                Start Your Journey
              </button>
              <button onClick={() => navigate('/dashboard')} className="px-10 py-5 bg-surface-container-high backdrop-blur-xl ghost-border text-on-surface rounded-full text-lg font-bold hover:bg-surface-bright transition-all">
                View Demo
              </button>
            </motion.div>
          </div>
        </section>

        {/* Features Area */}
        <section className="py-32 px-8 max-w-7xl mx-auto relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
            {/* Card 1 */}
            <motion.div 
              initial={{ opacity: 0, x: -30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="md:col-span-7 bg-surface-container-high/60 backdrop-blur-xl p-12 rounded-[3rem] ghost-border flex flex-col justify-between group hover:bg-surface-bright transition-all duration-500"
            >
              <div className="mb-12">
                <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mb-8 ai-pulse-border">
                  <span className="material-symbols-outlined text-primary text-3xl">hub</span>
                </div>
                <h3 className="font-headline text-4xl font-bold text-on-surface mb-6">Hybrid Recommendations</h3>
                <p className="text-on-surface-variant text-lg leading-relaxed max-w-md">
                  Our proprietary algorithm blends semantic search with behavioral patterns to surface resources you actually need, not just what's popular.
                </p>
              </div>
              <div className="h-40 w-full rounded-2xl bg-surface-container-lowest/50 overflow-hidden relative">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-transparent z-10"></div>
                <img alt="Abstract network" className="w-full h-full object-cover opacity-50 mix-blend-overlay" src="https://lh3.googleusercontent.com/aida-public/AB6AXuC0oFL4_AcRhsEmTWb6s397FIzFj2wHRvcLU2mW4o3WE3ataZFa7NVTepIC5D4sMPHdEwQqMykPR12zZf7jSz-HAppo9gUjExJC5CRrOUiLq-EQaLDTggJ5QxUfa3ZxcDS4PYJCuDwRXLUEFUVkuPs8ohXTZRyUdC0CyFyqyzusp20jtDMtf0XOIn8rJim7HJyvDbs3EojnfbPJDY6eNvsRYuQE74AiBXa7pXUtZRB_ErhHXBkQtwjSsJ6vQiDJbUQDQkfzjzldXLE" />
              </div>
            </motion.div>

            {/* Card 2 */}
            <motion.div 
              initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
              className="md:col-span-5 bg-surface-container-low/60 backdrop-blur-xl p-12 rounded-[3rem] ghost-border flex flex-col group hover:bg-surface-bright transition-all duration-500"
            >
              <div className="w-14 h-14 bg-secondary/10 rounded-2xl flex items-center justify-center mb-8 ai-pulse-border">
                <span className="material-symbols-outlined text-secondary text-3xl">auto_awesome</span>
              </div>
              <h3 className="font-headline text-4xl font-bold text-on-surface mb-6 leading-tight">Generative AI Paths</h3>
              <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
                Stop following static syllabi. RecMind crafts dynamic roadmaps that adjust in real-time based on your quiz performance and focus sessions.
              </p>
              <div className="mt-auto pt-8 flex items-center gap-4 border-t border-outline-variant/10">
                <div className="flex -space-x-4">
                  <div className="w-10 h-10 rounded-full border-2 border-surface bg-surface-container-high overflow-hidden">
                    <img alt="User avatar" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAyVociHlhQ39ScmfsrJf-N_stvF4ivazV9trRsOOXaS9WcTnxXo73XiYfzvY_VKsAmOC6nsxH1d5uIY9YnAYjVb_sxB3HEJyHLD7Tmhz7YvoEv7OKbrEXNuaHMdruDYHmD-z-fah_Kl9AWlMO0q0ezJmggAqn8rw-VS3MKsrLlC5wWxHcH9OOyleIa2Ly0l650C-f56qbwpR4FbSVWfvtAjXVBwJarf4rdIz8XeigEPuD0Vt5m_Flpq5bNGgj7jt8N9qpZcMzFVa0" />
                  </div>
                  <div className="w-10 h-10 rounded-full border-2 border-surface bg-surface-container-high overflow-hidden">
                    <img alt="User avatar" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAUVDTHHwgFria4K2ns9HZiWI4QPjJqJj31zegX7DEeJRweWc038Fx8POGhUv-OLF6-76njgXX7kEaOP5wxct7atmSdknHRzc_wxSt-IPSPyaQ4Po6Z2n_8JlK9NBYJ6DHBxEVt3CH4874JuK2G3LSA6hpVJ6eFCnyYL1CH4aI5ALwzec58a1LHdq_V7yHwh7Wl7MRJ3XWnf7hI__8LNmK9ercsXccR8gP1N2XAGMj1Le35KL4K_xliN9uTV-Q8WuAiCuXg55Tavpw" />
                  </div>
                </div>
                <span className="text-sm font-label text-on-surface-variant">Used by 12k+ creators</span>
              </div>
            </motion.div>

            {/* Card 3 */}
            <motion.div 
              initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
              className="md:col-span-12 bg-surface-container-high/40 backdrop-blur-xl p-12 rounded-[3rem] ghost-border grid md:grid-cols-2 gap-12 items-center group hover:bg-surface-bright transition-all duration-500"
            >
              <div>
                <div className="w-14 h-14 bg-tertiary/10 rounded-2xl flex items-center justify-center mb-8 ai-pulse-border">
                  <span className="material-symbols-outlined text-tertiary text-3xl">chat_bubble</span>
                </div>
                <h3 className="font-headline text-4xl font-bold text-on-surface mb-6">Contextual AI Assistant</h3>
                <p className="text-on-surface-variant text-lg leading-relaxed mb-8">
                  A dedicated companion that lives within your learning workflow. Ask questions about specific courses or request deep-dives into complex topics on the fly.
                </p>
                <a onClick={() => navigate('/assistant')} className="cursor-pointer inline-flex items-center gap-2 text-primary font-bold hover:gap-4 transition-all">
                  Explore the Assistant <span className="material-symbols-outlined">arrow_forward</span>
                </a>
              </div>
              <div className="relative h-64 md:h-full min-h-[300px] rounded-2xl overflow-hidden bg-surface-container-lowest">
                <img alt="Fluid art" className="absolute inset-0 w-full h-full object-cover opacity-60" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAwiCNMi09A8W8uqQEFAH1K2JPtc0amq8WjMxF6AbAsaHA_zHPvDNsiiAyDVKcqVC0n_pzbSkuMAIBkpUOyVSeHdD9A3cD94Qp7mN96ta9WzJAVX718byT32YL8s1l5XTzCqqWbTPC3F3fZRj_3kZYrHxwpCW6bg6670pMIJRyA8hMNccyjCOiDcV17QLMwXiTy4wBDqFHj0_Kr-gc3qL2EVGyOB_g4jcAd0-yYYC9JitIxiW0uJ4XvzrvthB743vyTqBapq8oh_u4" />
                <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest to-transparent"></div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Social Proof/Gamification Section */}
        <section className="py-32 px-8 overflow-hidden relative z-10">
          <div className="max-w-7xl mx-auto relative">
            <div className="grid md:grid-cols-2 gap-16 items-center">
              <div className="relative order-2 md:order-1">
                {/* Mock Learning Pulse UI */}
                <div className="relative z-10 space-y-6">
                  {/* Progress Card */}
                  <div className="bg-surface-container-high p-8 rounded-2xl ghost-border shadow-[0_0_64px_rgba(83,221,252,0.1)] -rotate-2 transform hover:rotate-0 transition-transform duration-700">
                    <div className="flex justify-between items-end mb-6">
                      <div>
                        <p className="text-on-surface-variant font-label uppercase tracking-widest text-xs mb-1">Current Mastery</p>
                        <h4 className="font-headline text-2xl font-bold">Neural Architect</h4>
                      </div>
                      <div className="text-right">
                        <p className="text-secondary font-bold text-2xl">LVL 42</p>
                        <p className="text-on-surface-variant text-xs">2,450 / 3,000 XP</p>
                      </div>
                    </div>
                    <div className="h-3 w-full bg-surface-container-lowest rounded-full overflow-hidden">
                      <div className="h-full w-[82%] bg-gradient-to-r from-primary to-secondary rounded-full relative">
                        <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                      </div>
                    </div>
                  </div>

                  {/* Small Floating Stats */}
                  <div className="grid grid-cols-2 gap-6 translate-x-12">
                    <div className="bg-surface-container-high p-6 rounded-2xl ghost-border rotate-3 hover:rotate-0 transition-transform">
                      <p className="text-on-surface-variant text-xs mb-2">Daily Streak</p>
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-error" style={{ fontVariationSettings: "'FILL' 1" }}>local_fire_department</span>
                        <span className="text-2xl font-bold">14 Days</span>
                      </div>
                    </div>
                    <div className="bg-surface-container-high p-6 rounded-2xl ghost-border -rotate-6 hover:rotate-0 transition-transform">
                      <p className="text-on-surface-variant text-xs mb-2">Resources Saved</p>
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>bookmark</span>
                        <span className="text-2xl font-bold">128</span>
                      </div>
                    </div>
                  </div>
                </div>
                {/* Decorative Glow */}
                <div className="absolute -top-10 -left-10 w-64 h-64 bg-secondary/20 blur-[100px] rounded-full -z-10"></div>
              </div>
              <motion.div 
                initial={{ opacity: 0, x: 20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}
                className="order-1 md:order-2"
              >
                <h2 className="font-headline text-5xl md:text-6xl font-extrabold tracking-tighter mb-8 leading-tight">
                  Your Growth, <br/><span className="text-tertiary">Quantified.</span>
                </h2>
                <p className="text-on-surface-variant text-xl leading-relaxed mb-10">
                  Learning isn't a linear path—it's an evolution. RecMind tracks your progress across the digital landscape, rewarding your curiosity with exclusive insights and community badges.
                </p>
                <ul className="space-y-6">
                  <li className="flex items-center gap-4">
                    <span className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-lg">check</span>
                    </span>
                    <span className="text-lg font-medium">Smart Skill Validation</span>
                  </li>
                  <li className="flex items-center gap-4">
                    <span className="w-8 h-8 rounded-full bg-secondary/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-secondary text-lg">check</span>
                    </span>
                    <span className="text-lg font-medium">Industry Benchmark Syncing</span>
                  </li>
                  <li className="flex items-center gap-4">
                    <span className="w-8 h-8 rounded-full bg-tertiary/20 flex items-center justify-center">
                      <span className="material-symbols-outlined text-tertiary text-lg">check</span>
                    </span>
                    <span className="text-lg font-medium">Peer-to-Peer Knowledge Exchange</span>
                  </li>
                </ul>
              </motion.div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}
            className="max-w-5xl mx-auto bg-surface-container-high rounded-[3rem] ghost-border p-16 text-center relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-secondary/5"></div>
            <div className="relative z-10">
              <h2 className="font-headline text-5xl font-extrabold mb-8 tracking-tighter">Ready to curate your future?</h2>
              <p className="text-on-surface-variant text-xl max-w-xl mx-auto mb-12">
                Join 50,000+ learners who have escaped the algorithmic loops and started mastering their craft.
              </p>
              <button onClick={() => navigate('/register')} className="px-12 py-5 bg-on-surface text-surface rounded-full text-lg font-bold hover:scale-105 transition-transform">
                Join the Ethereal Archive
              </button>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full py-20 px-8 bg-surface border-t border-[#48474a]/5 relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8 max-w-7xl mx-auto">
          <div className="text-xl font-black text-on-surface font-headline">RecMind</div>
          <div className="flex flex-wrap justify-center gap-8 font-body text-sm font-medium">
            <a className="text-on-surface/40 hover:text-on-surface transition-colors opacity-80 hover:opacity-100" href="#">Privacy</a>
            <a className="text-on-surface/40 hover:text-on-surface transition-colors opacity-80 hover:opacity-100" href="#">Terms</a>
            <a className="text-on-surface/40 hover:text-on-surface transition-colors opacity-80 hover:opacity-100" href="#">API</a>
            <a className="text-on-surface/40 hover:text-on-surface transition-colors opacity-80 hover:opacity-100" href="#">Changelog</a>
          </div>
          <div className="text-on-surface/40 font-body text-sm font-medium">
            © 2026 RecMind AI. The Ethereal Archive.
          </div>
        </div>
      </footer>
    </div>
  )
}
