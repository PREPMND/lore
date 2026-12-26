import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useApi } from '../lib';
import { SiteFooter, SiteHeader, type Site } from './Landing';

const UPDATED = '4 December 2026';

/** Terms, Privacy, Refunds and Contact. The owner's details come from the server's LEGAL_* / CONTACT_* settings. */
export default function Legal() {
  const { pathname } = useLocation();
  const { data: s } = useApi<Site>('/public/site');
  const who = s?.owner || 'the owner of DSA Expedition';
  const mail = s?.email ? <a className="text-accent" href={`mailto:${s.email}`}>{s.email}</a> : <>the address on the Contact page</>;
  const pages: Record<string, [string, [string, ReactNode][]]> = {
    '/terms': ['Terms of use', [
      ['Who runs this', <>DSA Expedition is an online practice service run by {who}. By creating an account you agree to these terms.</>],
      ['Your account', 'Give a working email address, keep your password private, and use one account per person. If you are under 18, use the service only with permission from a parent or guardian.'],
      ['What the service is', 'Practice scenarios, an editor, revision tools and community features for interview preparation. Scenarios are original practice material. They are not real assessment questions from any company, and we do not promise a job, an interview or a result.'],
      ['Paid plans', 'Premium plans and the Placement Pass are single payments for the number of days shown at checkout. They do not renew automatically. Store items stay unlocked on your account for as long as the service runs. Payments are handled by Razorpay.'],
      ['Codes and invites', 'Discount codes and invite rewards have no cash value. We may withdraw rewards gained through fake or duplicate accounts.'],
      ['Please do not', 'Copy or resell scenarios, scrape the site, share one paid account between people, upload anything unlawful, or harass other members. We may limit or close accounts that do.'],
      ['Your content', 'Your notes, code, projects and posts remain yours. You allow us to store them, and to show to others the things you choose to publish.'],
      ['Availability', 'We work to keep the service running, but it is provided as it is and may sometimes be unavailable. To the extent the law allows, our liability is limited to what you paid in the previous 12 months.'],
      ['Other names', 'LeetCode and Codeforces belong to their owners. DSA Expedition is not affiliated with them.'],
      ['Changes and law', 'If these terms change in an important way we will say so on the site. Indian law applies.'],
    ]],
    '/privacy': ['Privacy policy', [
      ['What we store', 'Your name, email and a one-way hash of your password. Your practice history, notes, code and settings. Your guild and community posts, if you use them. LeetCode or Codeforces usernames and public history, if you link them.'],
      ['Payments', 'Razorpay collects your card, UPI or bank details. We never see or store them. We keep the order number, plan, amount and status.'],
      ['Safety records', 'We use IP addresses briefly to limit abuse. For Premium accounts we keep a scrambled form of recent network addresses to notice account sharing. Premium text carries an invisible account mark so leaks can be traced.'],
      ['Identity proof', 'Challenge winners may upload a document to confirm who they are. Only admins can open it, and it is deleted once the review is finished.'],
      ['Cookies and storage', 'One sign-in cookie, which is essential. Your browser also remembers small preferences such as your theme. We do not use advertising or tracking cookies.'],
      ['Who processes data for us', 'Hosting (Vercel and Render), encrypted database copies (Backblaze), email (Brevo), payments (Razorpay) and fonts (Google). AI features send the problem or your typed guess to the AI provider, without your name or email. Some of these are outside India.'],
      ['What others can see', 'Leaderboards show your name, guild and points. Public certificates show the name you choose to print. Your email is never shown to other learners.'],
      ['How long', 'We keep your data while your account exists. Backups may hold deleted data for about 30 days. Payment records are kept as the law requires.'],
      ['Your choices', <>You can ask for a copy of your data, a correction, or deletion of your account. Write to {mail} from your account email. We will reply within 30 days. This is also where to send a privacy complaint.</>],
      ['We do not sell your data', 'We do not sell or rent personal data.'],
    ]],
    '/refunds': ['Cancellation and refunds', [
      ['No auto-renewal', 'Every plan is a single payment, so there is nothing to cancel. Access ends when your days run out.'],
      ['Premium and Placement Pass', 'You can ask for a full refund within 7 days of paying if you have used the paid features only lightly. After 7 days, or after heavy use, payments are normally not refunded.'],
      ['Store items', 'Themes, avatars and packs can be refunded within 7 days if they do not work as described.'],
      ['Charged twice or not unlocked', 'If you paid and did not get access, or were charged twice, we will fix it or refund the extra payment, whenever it happened.'],
      ['How to ask', <>Write to {mail} from your account email with the payment date. We reply within 3 working days. Approved refunds go back to the original payment method, usually within 5 to 7 working days.</>],
      ['After a refund', 'The days or item that the payment gave are removed from your account.'],
      ['Delivery', 'Everything is digital and unlocks on your account right after payment. Nothing is shipped.'],
    ]],
    '/contact': ['Contact', [
      ['Write to us', s ? (s.email ? <>Email {mail}. We usually reply within 3 working days.</> : 'Contact details will be added here soon.') : 'Loading…'],
      ...(s?.phone ? [['Phone', s.phone] as [string, ReactNode]] : []),
      ...(s?.owner || s?.address ? [['Operated by', <>{s?.owner}{s?.owner && s?.address && <br />}{s?.address}</>] as [string, ReactNode]] : []),
    ]],
  };
  const [title, sections] = pages[pathname] || pages['/contact'];
  useEffect(() => { document.title = `${title} · DSA Expedition`; window.scrollTo(0, 0); return () => { document.title = 'DSA Expedition'; }; }, [title]);
  return (
    <div className="site-page min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-5 pt-6">
        <h1 className="h-display text-4xl">{title}</h1>
        {pathname !== '/contact' && <p className="mt-2 text-sm text-muted">Last updated {UPDATED}</p>}
        {sections.map(([h, b]) => <section key={h} className="mt-7"><h2 className="h-display text-xl">{h}</h2><p className="mt-1.5 leading-relaxed text-text/90">{b}</p></section>)}
      </main>
      <SiteFooter />
    </div>
  );
}
