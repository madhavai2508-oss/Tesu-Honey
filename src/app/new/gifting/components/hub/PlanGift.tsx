"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Briefcase, Cake, CalendarHeart, HandHeart, Heart, House, Mail, MessageCircle, PartyPopper, Phone, Sparkles, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { contact, footerBrand } from "../../../footer-content";
import { whatsappLink } from "../../lead-routing";
import { occasions, type Occasion } from "../../hub-content";

const ICONS: Record<string, LucideIcon> = {
  corporate: Briefcase,
  birthday: Cake,
  wedding: Heart,
  anniversary: CalendarHeart,
  festival: PartyPopper,
  thanks: HandHeart,
  "new-home": House,
  other: Sparkles,
};

/**
 * "Plan a gift": the button and its pop-up.
 *
 * Step 1 asks the occasion. Corporate gifting goes on to the corporate enquiry form (opened on
 * arrival, see `PlanAutoOpen`). Any other occasion has no ordering flow yet, so step 2 hands it to
 * a person: WhatsApp (when a number is configured), a call, or an email, with the occasion
 * already in the message so nobody has to explain it twice.
 */
export function PlanGift({ label = "Plan a gift", className = "dg-btn dg-btn--primary" }: { label?: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [picked, setPicked] = useState<Occasion | null>(null);

  const open = () => {
    setPicked(null);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();

  const choose = (o: Occasion) => {
    if (o.route === "corporate") {
      close();
      router.push("/gifting/corporate?plan=1");
      return;
    }
    setPicked(o);
  };

  const message = picked ? `Hello Dihat, I would like to plan a gift for: ${picked.label}.` : "";
  const wa = picked ? whatsappLink(message) : null;

  return (
    <>
      <button type="button" className={className} onClick={open}>
        {label}
      </button>

      <dialog
        ref={dialog}
        className="gh-dlg"
        aria-labelledby="gh-dlg-title"
        // A click on the backdrop (the dialog element itself) closes it.
        onClick={(e) => e.target === dialog.current && close()}
      >
        <div className="gh-dlg__panel">
          <button type="button" className="gh-dlg__x" onClick={close} aria-label="Close">
            <X size={20} strokeWidth={1.5} aria-hidden />
          </button>

          {!picked ? (
            <>
              <p className="dg-eyebrow">Plan a gift</p>
              <h2 id="gh-dlg-title" className="gh-dlg__title">What is the occasion?</h2>
              <ul className="gh-occ">
                {occasions.map((o) => {
                  const Icon = ICONS[o.id] ?? Sparkles;
                  return (
                    <li key={o.id}>
                      <button type="button" className="gh-occ__btn" onClick={() => choose(o)}>
                        <Icon size={22} strokeWidth={1.4} aria-hidden />
                        <span className="gh-occ__label">{o.label}</span>
                        <span className="gh-occ__hint">{o.hint}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <>
              <p className="dg-eyebrow">{picked.label}</p>
              <h2 id="gh-dlg-title" className="gh-dlg__title">Let us help you plan it</h2>
              <p className="gh-dlg__text">
                Our gift boxes for this occasion are opening soon. Tell us what you have in mind and a person
                from our team will help you directly. Your occasion is already in the message.
              </p>
              <div className="gh-dlg__actions">
                {wa && (
                  <a href={wa} target="_blank" rel="noopener" className="dg-btn dg-btn--primary">
                    <MessageCircle size={18} strokeWidth={1.5} aria-hidden />
                    Message us on WhatsApp
                  </a>
                )}
                <a href={contact.tel} className={`dg-btn ${wa ? "dg-btn--ghost" : "dg-btn--primary"}`}>
                  <Phone size={18} strokeWidth={1.5} aria-hidden />
                  Call {contact.phone}
                </a>
                <a
                  href={`${footerBrand.email}?subject=${encodeURIComponent(`Gift enquiry: ${picked.label}`)}&body=${encodeURIComponent(message)}`}
                  className="dg-btn dg-btn--ghost"
                >
                  <Mail size={18} strokeWidth={1.5} aria-hidden />
                  Email us
                </a>
              </div>
              <button type="button" className="gh-dlg__back" onClick={() => setPicked(null)}>
                <ArrowLeft size={16} strokeWidth={1.6} aria-hidden /> Choose a different occasion
              </button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
