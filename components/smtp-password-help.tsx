'use client'

import { useId, useRef } from 'react'
import { CircleHelp, ExternalLink, X } from 'lucide-react'

export default function SmtpPasswordHelp() {
  const dialog=useRef<HTMLDialogElement>(null)
  const titleId=useId(),dialogId=useId()
  const linkClass='mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#173b65] underline underline-offset-2'
  return <>
    <button type="button" aria-label="How do I get my SMTP or app password?" aria-haspopup="dialog" aria-controls={dialogId} title="How to get your SMTP or app password" onClick={()=>dialog.current?.showModal()} className="inline-flex size-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#0b1f3a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><CircleHelp className="size-4" aria-hidden="true"/></button>
    <dialog ref={dialog} id={dialogId} aria-labelledby={titleId} onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close()}} className="m-auto max-h-[85svh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-[#0b1f3a] shadow-2xl backdrop:bg-slate-950/60">
      <div className="p-5 sm:p-6">
        <header className="flex items-start justify-between gap-4"><div><h2 id={titleId} className="text-lg font-bold">Get your SMTP or app password</h2><p className="mt-2 text-sm font-normal leading-6 text-slate-600">This password comes from your email provider. An app password lets Dara connect to your mailbox; it is separate from your Dara sign-in password.</p></div><button type="button" autoFocus onClick={()=>dialog.current?.close()} aria-label="Close SMTP password help" className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><X className="size-5"/></button></header>
        <div className="mt-5 space-y-3 text-sm font-normal leading-6">
          <details open className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-semibold">Gmail / Google Workspace</summary>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-600"><li>Sign in to the Google account for the mailbox you want to connect.</li><li>Open your Google Account security settings and enable <strong>2-Step Verification</strong>.</li><li>Open <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#173b65] underline">App passwords</a>, name the app <strong>Dara</strong>, and generate a password.</li><li>Copy the 16-character password into this SMTP password field. Remove spaces between the groups.</li></ol>
            <p className="mt-3 text-xs text-slate-500">If App passwords is missing, your account or organization may restrict it. For a work mailbox, ask your Google Workspace administrator.</p>
            <a href="https://support.google.com/accounts/answer/185833?hl=en" target="_blank" rel="noopener noreferrer" className={linkClass}>Google’s app password guide<ExternalLink className="size-3"/></a>
          </details>
          <details className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-semibold">Business email / hosting / cPanel</summary>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-600"><li>Open the control panel provided by the company hosting your email.</li><li>Find <strong>Email Accounts</strong>, choose the mailbox, and look for <strong>Connect Devices</strong> or mail client setup.</li><li>Use the outgoing SMTP server and secure port shown there. The SMTP password is usually that mailbox’s password, or a separate SMTP credential supplied by the provider.</li><li>If you do not know the password, ask your email administrator or hosting provider to help you get or reset the mailbox credential.</li></ol>
            <a href="https://docs.cpanel.net/cpanel/email/set-up-mail-client/" target="_blank" rel="noopener noreferrer" className={linkClass}>cPanel mail setup guide<ExternalLink className="size-3"/></a>
          </details>
          <details className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-semibold">Zoho Mail</summary>
            <p className="mt-3 text-slate-600">If multi-factor authentication is enabled, open your Zoho Account security settings and generate an application-specific password for Dara. Paste that generated password here. Use your account’s published SMTP settings for the server and port.</p>
            <a href="https://www.zoho.com/mail/help/adminconsole/two-factor-authentication.html" target="_blank" rel="noopener noreferrer" className={linkClass}>Zoho’s app password instructions<ExternalLink className="size-3"/></a>
          </details>
          <details className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-semibold">Outlook / Microsoft 365</summary>
            <p className="mt-3 text-slate-600">Microsoft mailboxes may require Microsoft sign-in (OAuth) rather than a password. Outlook.com lists OAuth2 as its SMTP authentication method, so an app password may not work with this password-only form. Ask your Microsoft 365 administrator whether your mailbox supports the SMTP connection shown here.</p>
            <a href="https://support.microsoft.com/en-us/outlook/pop-imap-and-smtp-settings-for-outlook-com" target="_blank" rel="noopener noreferrer" className={linkClass}>Microsoft’s SMTP requirements<ExternalLink className="size-3"/></a>
          </details>
        </div>
        <div className="mt-5 flex justify-end border-t border-slate-200 pt-4"><button type="button" onClick={()=>dialog.current?.close()} className="rounded-xl bg-[#0b1f3a] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#173b65]">Got it</button></div>
      </div>
    </dialog>
  </>
}
