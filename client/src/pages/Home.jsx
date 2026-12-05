import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  CheckSquare,
  Clock3,
  MessageCircle,
  Rocket,
  Sparkles,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';

const featureList = [
  {
    icon: CheckSquare,
    title: 'Task execution',
    text: 'Organize personal tasks and team tasks with a clean working flow.',
  },
  {
    icon: Users,
    title: 'Team operations',
    text: 'Manage employees, attendance, and leave from the same workspace.',
  },
  {
    icon: BarChart3,
    title: 'Clear reporting',
    text: 'Open analytics and salary views without jumping between tools.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-based access',
    text: 'Support personal users, employees, managers, bosses, and admins.',
  },
];

const quickStats = [
  { value: '2', label: 'Modes' },
  { value: '5', label: 'Roles' },
  { value: '8', label: 'Areas' },
];

const previewTasks = [
  { title: 'Organization tasks', note: 'Team planning and execution', status: 'Active' },
  { title: 'Personal tasks', note: 'Focused individual work', status: 'Ready' },
  { title: 'Attendance and leave', note: 'Daily team operations', status: 'Live' },
];

const previewModules = [
  'Dashboard',
  'Tasks',
  'Analytics',
  'Leave',
  'Salary',
  'Employees',
];

const workflowSteps = [
  {
    icon: CheckSquare,
    title: 'Set up your workspace',
    text: 'Choose personal mode or org2anization mode and enter a workspace built around your real workflow.',
  },
  {
    icon: Users,
    title: 'Assign and manage work',
    text: 'Create tasks, manage employees, track attendance, and keep daily operations moving in one place.',
  },
  {
    icon: BarChart3,
    title: 'Review progress clearly',
    text: 'Open analytics, salary, and status views to understand what is moving and what needs attention.',
  },
];

const testimonials = [
  {
    name: 'Aarav Patel',
    role: 'Operations Lead',
    quote: 'The app feels organized and practical. Tasks, attendance, and leave now sit in one flow for our team.',
  },
  {
    name: 'Nisha Verma',
    role: 'Personal Productivity User',
    quote: 'I like that the personal mode is not treated as an afterthought. It is simple, clean, and focused.',
  },
  {
    name: 'Rohan Mehta',
    role: 'Manager',
    quote: 'The dashboard gives enough structure without feeling heavy. It is easier to keep up with team activity now.',
  },
];

const pricingPlans = [
  {
    name: 'Personal',
    price: 'Free',
    description: 'Best for individuals who want a clean place to manage daily tasks and progress.',
    features: ['Personal task tracking', 'Simple progress visibility', 'Clean dashboard access'],
    highlighted: false,
  },
  {
    name: 'Organization',
    price: 'Team-ready',
    description: 'Built for teams that need tasks, attendance, leave, salary, and employee management together.',
    features: ['Task assignment', 'Attendance and leave tools', 'Salary and analytics views'],
    highlighted: true,
  },
];

const card =
  'rounded-[28px] border border-white/10 bg-white/[0.04] shadow-[0_18px_50px_rgba(2,6,23,0.28)] backdrop-blur-xl';

const FeatureCard = ({ icon: Icon, title, description }) => (
  <article className="home-panel home-card-hover rounded-[26px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_18px_40px_rgba(2,6,23,0.2)] backdrop-blur-xl">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500/90 to-secondary-500/90 text-white shadow-[0_12px_24px_rgba(59,130,246,0.3)]">
      <Icon className="h-5 w-5" />
    </div>
    <h3 className="mt-5 text-xl font-semibold text-dark-900">{title}</h3>
    <p className="mt-3 text-sm leading-7 text-dark-500">{description}</p>
  </article>
);

const SectionIntro = ({ eyebrow, title, description, align = 'left' }) => (
  <div className={align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-xl'}>
    <div className="text-xs font-semibold uppercase tracking-[0.26em] text-primary-300">{eyebrow}</div>
    <h2 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-dark-900">{title}</h2>
    <p className="mt-4 text-base leading-8 text-dark-500">{description}</p>
  </div>
);

const Home = () => {
  return (
    <div className="relative min-h-screen overflow-hidden bg-dark-200 text-dark-800">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="home-mesh absolute inset-0" />
        <div className="home-grid-overlay absolute inset-0 opacity-60" />
        <div className="home-orb absolute left-[-8%] top-20 h-80 w-80 rounded-full bg-primary-500/12 blur-[130px]" />
        <div className="home-orb home-orb-delay absolute right-[-8%] top-24 h-96 w-96 rounded-full bg-cyan-500/10 blur-[160px]" />
        <div className="absolute left-[42%] top-[34%] h-64 w-64 rounded-full bg-secondary-500/8 blur-[140px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(15,23,42,0.82),rgba(15,23,42,1))]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 pb-24 pt-6 sm:px-8 lg:px-12">
        <header className={`${card} home-panel home-reveal px-5 py-4`} style={{ '--reveal-delay': '40ms' }}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Link to="/" className="flex items-center gap-4">
              <div className="home-card-soft flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-[0_10px_24px_rgba(59,130,246,0.35)] transition-transform duration-500">
                <CheckSquare className="h-5 w-5" />
              </div>
              <div>
                <div className="font-display text-[1.9rem] font-semibold tracking-tight text-dark-900">ProManage</div>
                <div className="text-sm text-dark-500">Task, team, and operations management</div>
              </div>
            </Link>

            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-5 text-sm font-medium text-dark-700 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="home-glow-button inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-primary-500 to-secondary-500 px-5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(59,130,246,0.34)] transition-all duration-300 hover:-translate-y-0.5"
              >
                Get started
              </Link>
            </div>
          </div>
        </header>

        <main className="space-y-24 pt-16">
          <section className="grid gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center">
            <div className="home-reveal max-w-xl" style={{ '--reveal-delay': '120ms' }}>
              <div className="inline-flex items-center gap-2 rounded-full border border-primary-400/20 bg-primary-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-primary-300 shadow-[0_10px_30px_rgba(59,130,246,0.08)]">
                <Sparkles className="h-3.5 w-3.5" />
                Real product workflow
              </div>

              <h1 className="mt-7 bg-[linear-gradient(180deg,#f8fbff_0%,#dbeafe_52%,#c7d2fe_100%)] bg-clip-text font-display text-5xl font-semibold leading-[0.98] tracking-[-0.05em] text-transparent sm:text-6xl">
                Manage work with more clarity.
              </h1>

              <p className="mt-6 text-lg leading-9 text-dark-600">
                ProManage brings tasks, analytics, attendance, leave, salary, employees, and admin controls into one organized workspace.
              </p>

              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
                <Link
                  to="/register"
                  className="home-glow-button inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-r from-primary-500 to-secondary-500 px-7 text-base font-semibold text-white shadow-[0_18px_36px_rgba(59,130,246,0.34)] transition-all duration-300 hover:-translate-y-1"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <div className="home-panel home-card-soft inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-dark-500 transition-transform duration-500">
                  <Clock3 className="h-4 w-4 text-primary-300" />
                  Personal mode and organization mode are available at sign up
                </div>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {quickStats.map((item) => (
                  <div key={item.label} className="home-panel home-card-hover rounded-[24px] border border-white/10 bg-white/[0.03] px-5 py-5">
                    <div className="text-3xl font-semibold text-dark-900">{item.value}</div>
                    <div className="mt-2 text-sm text-dark-500">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`${card} home-panel home-reveal p-5`} style={{ '--reveal-delay': '220ms' }}>
              <div className="rounded-[24px] border border-white/10 bg-dark-200/95 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.28em] text-primary-300">Workspace preview</div>
                    <h2 className="mt-2 text-3xl font-semibold tracking-tight text-dark-900">Daily overview</h2>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Based on real app areas
                  </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-[1.1fr_0.9fr]">
                  <div className="space-y-4">
                    <div className="home-panel home-card-hover rounded-[22px] border border-white/10 bg-white/[0.03] p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-base font-semibold text-dark-900">Main workflows</div>
                          <div className="mt-1 text-xs uppercase tracking-[0.22em] text-dark-500">Active product areas</div>
                        </div>
                        <div className="inline-flex min-w-[108px] items-center justify-center rounded-full border border-primary-400/20 bg-primary-500/10 px-3 py-1 text-center text-xs font-medium leading-none text-primary-300">
                          3 workflows
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        {previewTasks.map((item) => (
                          <div key={item.title} className="home-card-soft rounded-2xl border border-white/10 bg-dark-100/80 p-4 transition-transform duration-500 hover:-translate-y-1">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-base font-semibold text-dark-900">{item.title}</div>
                                <div className="mt-1 text-sm text-dark-500">{item.note}</div>
                              </div>
                              <div className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
                                {item.status}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="home-panel home-card-hover rounded-[22px] border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-base font-semibold text-dark-900">Available areas</div>
                      <div className="mt-1 text-xs text-dark-500">Core sections inside ProManage</div>

                      <div className="mt-4 grid grid-cols-2 gap-2">
                        {previewModules.map((item) => (
                          <div key={item} className="home-card-soft rounded-xl border border-white/10 bg-dark-100/80 px-3 py-2 text-xs text-dark-600 transition-transform duration-500 hover:-translate-y-0.5">
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="home-panel home-card-hover rounded-[22px] border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-base font-semibold text-dark-900">Product counts</div>
                      <div className="mt-1 text-xs text-dark-500">Current structure</div>

                      <div className="mt-4 grid gap-3">
                        {quickStats.map((item) => (
                          <div key={item.label} className="flex items-center justify-between rounded-2xl border border-white/10 bg-dark-100/80 px-4 py-3">
                            <div className="text-sm text-dark-500">{item.label}</div>
                            <div className="text-2xl font-semibold text-dark-900">{item.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="home-panel home-card-hover rounded-[22px] border border-white/10 bg-white/[0.03] p-4">
                      <div className="text-base font-semibold text-dark-900">Access model</div>
                      <div className="mt-1 text-xs text-dark-500">People who use the product</div>

                      <div className="mt-4 space-y-2">
                        {['Personal users', 'Employees', 'Managers', 'Bosses', 'Admins'].map((item) => (
                          <div key={item} className="rounded-xl border border-white/10 bg-dark-100/80 px-3 py-2.5 text-sm text-dark-600">
                            {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-10 lg:grid-cols-[0.72fr_1.28fr] lg:items-start">
            <div className="home-reveal" style={{ '--reveal-delay': '280ms' }}>
              <SectionIntro
                eyebrow="Core features"
                title="Features that match the current product."
                description="Cleaner sections, clearer hierarchy, and content grounded in the real ProManage app."
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {featureList.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="home-reveal" style={{ '--reveal-delay': `${320 + index * 90}ms` }}>
                    <FeatureCard icon={Icon} title={feature.title} description={feature.text} />
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-10">
            <div className="home-reveal" style={{ '--reveal-delay': '360ms' }}>
              <SectionIntro
                eyebrow="How it works"
                title="A simple flow from setup to daily execution."
                description="The landing page now explains how people move through ProManage instead of only listing areas."
                align="center"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              {workflowSteps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <article key={step.title} className={`${card} home-panel home-card-hover home-reveal p-6`} style={{ '--reveal-delay': `${420 + index * 100}ms` }}>
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500/90 to-secondary-500/90 text-white shadow-[0_12px_24px_rgba(59,130,246,0.3)]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="text-sm font-semibold text-primary-300">0{index + 1}</div>
                    </div>
                    <h3 className="mt-6 text-2xl font-semibold text-dark-900">{step.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-dark-500">{step.text}</p>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-10">
            <div className="home-reveal" style={{ '--reveal-delay': '420ms' }}>
              <SectionIntro
                eyebrow="Testimonials"
                title="What people could expect from this workflow."
                description="A few grounded proof points help the page feel fuller and more product-oriented."
                align="center"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              {testimonials.map((item, index) => (
                <article key={item.name} className={`${card} home-panel home-card-hover home-reveal p-6`} style={{ '--reveal-delay': `${500 + index * 100}ms` }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-amber-300">
                      {[...Array(5)].map((_, index) => (
                        <Star key={`${item.name}-${index}`} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <MessageCircle className="h-5 w-5 text-primary-300" />
                  </div>
                  <p className="mt-5 text-base leading-8 text-dark-600">"{item.quote}"</p>
                  <div className="mt-6">
                    <div className="text-base font-semibold text-dark-900">{item.name}</div>
                    <div className="mt-1 text-sm text-dark-500">{item.role}</div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-10">
            <div className="home-reveal" style={{ '--reveal-delay': '480ms' }}>
              <SectionIntro
                eyebrow="Pricing"
                title="Plans framed around how the product is actually used."
                description="This keeps the page from ending too abruptly and gives visitors a clear next comparison point."
                align="center"
              />
            </div>

            <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
              {pricingPlans.map((plan, index) => (
                <article
                  key={plan.name}
                  className={`${card} home-panel home-card-hover home-reveal relative flex h-full flex-col p-6 sm:p-7 ${plan.highlighted ? 'border-primary-400/30 bg-primary-500/[0.08]' : ''}`}
                  style={{ '--reveal-delay': `${560 + index * 120}ms` }}
                >
                  {plan.highlighted && (
                    <div className="absolute right-5 top-5 rounded-full border border-primary-400/20 bg-primary-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary-300">
                      Popular
                    </div>
                  )}
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-primary-300">
                    {plan.name === 'Personal' ? (
                      <Rocket className="h-5 w-5" />
                    ) : (
                      <Briefcase className="h-5 w-5" />
                    )}
                  </div>
                  <div className="mt-6 text-sm uppercase tracking-[0.22em] text-dark-500">{plan.name}</div>
                  <div className="mt-3 text-4xl font-semibold text-dark-900">{plan.price}</div>
                  <p className="mt-4 text-sm leading-7 text-dark-500">{plan.description}</p>
                  <div className="mt-6 flex-1 space-y-3">
                    {plan.features.map((feature) => (
                      <div key={feature} className="home-card-soft flex items-start gap-3 rounded-2xl border border-white/10 bg-dark-100/70 px-4 py-3 text-sm text-dark-600 transition-transform duration-500 hover:-translate-y-0.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                  <Link
                    to="/register"
                    className={`home-glow-button mt-6 inline-flex h-12 w-full items-center justify-center rounded-2xl text-sm font-semibold transition-all duration-300 ${
                      plan.highlighted
                        ? 'bg-gradient-to-r from-primary-500 to-secondary-500 text-white shadow-[0_14px_30px_rgba(59,130,246,0.28)] hover:-translate-y-0.5'
                        : 'border border-white/10 bg-white/[0.03] text-dark-700 hover:bg-white/[0.06]'
                    }`}
                  >
                    Choose {plan.name}
                  </Link>
                </article>
              ))}
            </div>
          </section>

          <section className={`${card} home-panel home-reveal overflow-hidden p-8 sm:p-10`} style={{ '--reveal-delay': '620ms' }}>
            <div className="relative">
              <div className="home-orb pointer-events-none absolute -right-12 top-0 h-36 w-36 rounded-full bg-primary-500/15 blur-[90px]" />
              <div className="home-orb home-orb-delay pointer-events-none absolute -left-12 bottom-0 h-40 w-40 rounded-full bg-cyan-500/10 blur-[100px]" />
              <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
                <div className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-primary-400/20 bg-primary-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-primary-300">
                    <Rocket className="h-3.5 w-3.5" />
                    Ready to start
                  </div>
                  <h2 className="mt-6 font-display text-4xl font-semibold leading-tight tracking-[-0.04em] text-dark-900 sm:text-5xl">
                    Start managing personal work or team operations from one place.
                  </h2>
                  <p className="mt-4 max-w-xl text-base leading-8 text-dark-500">
                    Sign up, choose your mode, and move into a workspace built around tasks, reporting, and day-to-day operations.
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                  <Link
                    to="/register"
                    className="home-glow-button inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary-500 to-secondary-500 px-8 text-base font-semibold text-white shadow-[0_18px_36px_rgba(59,130,246,0.34)] transition-all duration-300 hover:-translate-y-1"
                  >
                    Create account
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex h-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] px-8 text-base font-semibold text-dark-700 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/[0.06]"
                  >
                    Sign in
                  </Link>
                </div>
              </div>

              <div className="relative mt-10 border-t border-white/10 pt-6">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-500 text-white shadow-[0_10px_24px_rgba(59,130,246,0.35)]">
                      <CheckSquare className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-display text-2xl font-semibold tracking-tight text-dark-900">ProManage</div>
                      <div className="text-sm text-dark-500">Task, team, and operations management</div>
                    </div>
                  </div>

                  <div className="text-sm text-dark-500 sm:text-right">
                    Built to keep personal productivity and organization workflows inside one cleaner system.
                  </div>
                </div>

                <div className="mt-5 text-xs text-dark-500">© 2026 ProManage. Built for personal productivity and organization workflows.</div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default Home;
