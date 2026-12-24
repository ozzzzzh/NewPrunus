import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';

interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

function LegalLayout({
  kicker,
  title,
  intro,
  sections,
}: {
  kicker: string;
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  const { language, t } = useAppPreferences();
  const updated = language === 'zh' ? '2026 年 12 月 24 日' : 'December 24, 2026';
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 pb-24 sm:px-6">
      <Link
        to="/"
        className="focus-ring inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('Back to dashboard')}
      </Link>
      <p className="mt-6 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-300/90">
        <ShieldCheck className="h-3.5 w-3.5" />
        {kicker}
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-7 text-slate-400">{intro}</p>
      <p className="mt-2 text-xs text-slate-600">
        {t('Last updated: {date}', { date: updated })}
      </p>
      <div className="mt-8 space-y-8">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-display text-lg font-semibold text-white">{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="mt-2 text-sm leading-7 text-slate-300">
                {paragraph}
              </p>
            ))}
            {section.bullets?.length ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-300">
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
      <div className="mt-10 flex flex-wrap gap-3 border-t border-[var(--line-subtle)] pt-5 text-xs text-slate-500">
        <Link to="/privacy" className="hover:text-slate-200">
          {t('Privacy Policy')}
        </Link>
        <Link to="/cookies" className="hover:text-slate-200">
          {t('Cookie Policy')}
        </Link>
        <Link to="/terms" className="hover:text-slate-200">
          {t('Terms of Service')}
        </Link>
        <a href="mailto:support@myprunus.com" className="hover:text-slate-200">
          support@myprunus.com
        </a>
      </div>
    </div>
  );
}

export function PrivacyPolicy() {
  const { language, t } = useAppPreferences();
  const zh = language === 'zh';
  return (
    <LegalLayout
      kicker={t('Legal')}
      title={t('Privacy Policy')}
      intro={
        zh
          ? '本政策说明 Skilltrail 在你使用学习服务时收集哪些信息、如何使用与保护这些信息，以及你可以如何管理它们。'
          : 'This policy explains what information Skilltrail collects when you use the learning service, how it is used and protected, and the choices you have.'
      }
      sections={
        zh
          ? [
              {
                heading: '我们收集的信息',
                bullets: [
                  '账户信息：昵称、邮箱地址、加密保存的密码、可选的头像选择，以及邮箱验证状态。',
                  '学习数据：生成或加入的课程与测验、学习进度、练习答案与点评、笔记与标注、知识树内容、学习计划设置和活动记录。',
                  '使用与设备信息：登录会话、保存偏好的本地存储、基本的错误与安全日志。',
                  '支付信息：购买付费套餐时由支付服务商处理账单信息；Skilltrail 不保存完整银行卡号。',
                ],
              },
              {
                heading: '信息如何使用',
                bullets: [
                  '提供、同步和恢复你的学习空间，保存练习与课后习题记录。',
                  '生成课程、练习点评和 AI 回答（当你主动请求这些功能时）。',
                  '发送验证邮件、密码重置邮件和必要的账户通知。',
                  '保障服务安全、排查故障并改进学习体验。',
                ],
              },
              {
                heading: '第三方服务',
                paragraphs: [
                  '我们可能使用电子邮件服务商（例如 Resend）发送验证与重置邮件；在你使用 AI 功能时，相关提示词和内容会发送给配置的模型服务商以生成结果；付费套餐可能由 Stripe 等支付服务商处理。具体服务以实际启用的配置为准。',
                ],
              },
              {
                heading: '保存与安全',
                paragraphs: [
                  '数据保存在服务提供商和我们的服务器中，传输过程使用加密连接，密码以哈希形式保存。学习数据会保留到你删除账户或主动清除相关内容为止；备份会在合理周期内轮换。',
                ],
              },
              {
                heading: '你的选择与权利',
                bullets: [
                  '你可以在个人中心修改昵称与头像，查看学习计划与学习记录。',
                  '你可以在账户设置中删除账户；删除后相关学习数据将从在线数据库中移除，既有备份在备份保留周期到期后清除。',
                  '如需访问、更正或导出你的数据，或对隐私有疑问，请联系 support@myprunus.com。',
                ],
              },
              {
                heading: '政策更新',
                paragraphs: [
                  '功能或法律要求变化时，我们可能更新本政策，并在页面顶部标注更新日期。继续使用服务即表示你知悉更新后的说明。',
                ],
              },
            ]
          : [
              {
                heading: 'Information we collect',
                bullets: [
                  'Account information: nickname, email address, hashed password, optional avatar choice and email verification status.',
                  'Learning data: generated or added courses and quizzes, progress, practice answers and reviews, notes and annotations, knowledge tree content, study-plan settings and activity events.',
                  'Usage and device information: session cookies, local preferences and basic error or security logs.',
                  'Payment information: when you buy a paid plan, the payment provider handles billing details; Skilltrail does not store full card numbers.',
                ],
              },
              {
                heading: 'How we use information',
                bullets: [
                  'Provide, sync and restore your learning space, including saved practice and exercise records.',
                  'Generate courses, practice reviews and AI answers when you request those features.',
                  'Send verification, password-reset and essential account emails.',
                  'Keep the service secure, diagnose failures and improve the learning experience.',
                ],
              },
              {
                heading: 'Service providers',
                paragraphs: [
                  'We may use an email provider such as Resend to deliver verification and reset emails. When you use AI features, relevant prompts and content are sent to the configured model provider to produce results. Paid plans may be processed by a payment provider such as Stripe. The providers in use depend on the configuration of this deployment.',
                ],
              },
              {
                heading: 'Storage and security',
                paragraphs: [
                  'Data is stored on our servers and service providers, transmitted over encrypted connections and passwords are stored as hashes. Learning data is kept until you delete your account or remove the content. Backups rotate on a reasonable schedule.',
                ],
              },
              {
                heading: 'Your choices and rights',
                bullets: [
                  'You can change your nickname and avatar and review your plan and records in Profile.',
                  'You can delete your account from account settings. Related learning data is removed from the online database, and existing backups expire with the backup retention cycle.',
                  'To request access, correction or export of your data, or to ask a privacy question, contact support@myprunus.com.',
                ],
              },
              {
                heading: 'Policy updates',
                paragraphs: [
                  'We may update this policy as features or legal requirements change, and the date at the top of this page will reflect the update.',
                ],
              },
            ]
      }
    />
  );
}

export function CookiePolicy() {
  const { language, t } = useAppPreferences();
  const zh = language === 'zh';
  return (
    <LegalLayout
      kicker={t('Legal')}
      title={t('Cookie Policy')}
      intro={
        zh
          ? '本声明说明 Skilltrail 如何使用 Cookie、本地存储和类似技术来保持登录、记住偏好并保存你的学习工作。'
          : 'This policy explains how Skilltrail uses cookies, local storage and similar technologies to keep you signed in, remember preferences and save your learning work.'
      }
      sections={
        zh
          ? [
              {
                heading: '我们使用的技术',
                bullets: [
                  '必要 Cookie：用于维持登录会话（例如 HttpOnly 会话 Cookie）和安全校验，不能通过关闭开关来禁用，否则无法登录或同步。',
                  '本地存储：保存主题、界面语言、本地课程工作区、Cookie 提示是否已确认等。未登录时，课程与进度仅保存在当前浏览器。',
                  '学习偏好：已登录用户的头像、学习计划和进度会与账户同步；课后习题和练习提交作为学习数据保存。',
                ],
              },
              {
                heading: '我们不使用的类型',
                paragraphs: [
                  '当前版本不使用广告追踪 Cookie，也不向广告网络出售你的学习数据。如果未来引入新的分析或营销型 Cookie，我们会先更新本声明并在需要时征得同意。',
                ],
              },
              {
                heading: '第三方',
                paragraphs: [
                  '支付页面（如启用）由支付服务商托管并遵循其自身的 Cookie 说明；发送邮件和生成 AI 内容由后端调用相应服务，不使用第三方广告 Cookie。',
                ],
              },
              {
                heading: '如何管理',
                bullets: [
                  '你可以随时在浏览器设置中清除或阻止 Cookie 与站点数据；阻止必要 Cookie 会导致无法保持登录。',
                  '退出登录会清除会话；已保存到账户的学习数据仍保留在你的账户中。',
                  '对 Cookie 有疑问请联系 support@myprunus.com。',
                ],
              },
            ]
          : [
              {
                heading: 'Technologies we use',
                bullets: [
                  'Essential cookies: a secure session cookie keeps you signed in. These are required for login and sync and cannot be switched off.',
                  'Local storage: remembers theme, interface language, the browser learning workspace and whether the cookie notice was dismissed. When you are signed out, courses and progress stay in this browser only.',
                  'Learning preferences and records: for signed-in users, avatar, study plan and progress sync with the account; exercise answers and practice submissions are stored as learning data.',
                ],
              },
              {
                heading: 'What we do not use',
                paragraphs: [
                  'This version does not use advertising tracking cookies or sell learning data to ad networks. If analytics or marketing cookies are introduced later, this policy will be updated and consent requested where required.',
                ],
              },
              {
                heading: 'Third parties',
                paragraphs: [
                  'Hosted checkout pages, if enabled, are operated by the payment provider under its own cookie policy. Emails and AI generation are handled server-side and do not set third-party advertising cookies.',
                ],
              },
              {
                heading: 'Managing cookies',
                bullets: [
                  'You can clear or block cookies and site data in your browser at any time. Blocking essential cookies prevents sign-in from being retained.',
                  'Signing out clears the session; learning data already saved to your account remains there.',
                  'Questions about cookies? Contact support@myprunus.com.',
                ],
              },
            ]
      }
    />
  );
}

export function TermsOfService() {
  const { language, t } = useAppPreferences();
  const zh = language === 'zh';
  return (
    <LegalLayout
      kicker={t('Legal')}
      title={t('Terms of Service')}
      intro={
        zh
          ? '使用 Skilltrail 即表示你同意以下基本条款。请在使用前阅读，尤其是关于账户、学习内容和付费套餐的说明。'
          : 'By using Skilltrail you agree to these basic terms. Please read them before using the service, especially the sections about accounts, learning content and paid plans.'
      }
      sections={
        zh
          ? [
              {
                heading: '服务内容',
                paragraphs: [
                  'Skilltrail 帮助你根据学习目标生成课程与测验、记录进度、提交练习并获得反馈，以及安排学习计划。AI 生成的内容可能存在错误或遗漏，请将其作为学习辅助并结合可靠资料核实。',
                ],
              },
              {
                heading: '账户与使用',
                bullets: [
                  '你应提供可用的邮箱并妥善保管登录凭证，对账户下发生的活动负责。',
                  '请勿滥用生成额度、干扰服务运行或尝试访问他人账户与数据。',
                  '你可以随时删除账户；删除操作不可恢复。',
                ],
              },
              {
                heading: '你的内容',
                paragraphs: [
                  '你输入的目标、笔记、标注、练习答案、上传资料和生成的学习内容归你所有。你选择分享到社区的路径会公开显示除个人答案、练习提交、笔记和个人进度以外的共享内容。',
                ],
              },
              {
                heading: '套餐与计费',
                bullets: [
                  '免费套餐和付费套餐的功能与额度以定价页和账单页显示为准。',
                  '付费套餐通过支付服务商结算，你可以按页面说明管理或取消订阅；已支付周期内的费用按适用规则处理。',
                  '若部署处于测试支付模式，购买不会产生真实扣款。',
                ],
              },
              {
                heading: '服务可用性与变更',
                paragraphs: [
                  '我们会努力保持服务稳定，但不保证不中断或完全无错误。我们可能调整功能、额度和本条款，并在本页面标注更新日期。',
                ],
              },
              {
                heading: '联系我们',
                paragraphs: ['如对本条款或服务有疑问，请联系 support@myprunus.com。'],
              },
            ]
          : [
              {
                heading: 'The service',
                paragraphs: [
                  'Skilltrail helps you generate courses and quizzes from learning goals, track progress, submit practice for feedback and plan your study rhythm. AI-generated content may contain mistakes or omissions; use it as a learning aid and verify important facts against reliable sources.',
                ],
              },
              {
                heading: 'Accounts and acceptable use',
                bullets: [
                  'Provide a working email address, keep your credentials safe and take responsibility for activity under your account.',
                  'Do not abuse generation quotas, disrupt the service or attempt to access another user’s account or data.',
                  'You may delete your account at any time; deletion cannot be undone.',
                ],
              },
              {
                heading: 'Your content',
                paragraphs: [
                  'Your goals, notes, annotations, practice answers, uploaded materials and generated learning content belong to you. If you choose to share a path to Community, shared content is public except personal answers, practice submissions, notes and personal progress.',
                ],
              },
              {
                heading: 'Plans and billing',
                bullets: [
                  'Free and paid plan features and quotas are those shown on the Pricing and Billing pages.',
                  'Paid plans are settled through the payment provider and can be managed or cancelled as described on those pages.',
                  'If this deployment runs in test billing mode, purchases do not create a real charge.',
                ],
              },
              {
                heading: 'Availability and changes',
                paragraphs: [
                  'We work to keep the service available but do not guarantee uninterrupted or error-free operation. Features, quotas and these terms may change, with the updated date shown on this page.',
                ],
              },
              {
                heading: 'Contact',
                paragraphs: ['Questions about these terms or the service? Contact support@myprunus.com.'],
              },
            ]
      }
    />
  );
}
