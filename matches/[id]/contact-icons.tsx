function WhatsAppIcon() {
  return (
    <div style={{ position: "relative", width: 24, height: 24 }}>
      <img
        src="/profile/icon-whatsapp-shape.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 0.42, top: 0.43, width: 23.164, height: 23.16 }}
      />
      <img
        src="/profile/icon-whatsapp-group1.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 0, top: 0, width: 24, height: 24 }}
      />
      <img
        src="/matches/icon-whatsapp-group2.svg"
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 5.98, top: 6.41, width: 12.128, height: 11.205 }}
      />
    </div>
  );
}

export function ContactIcons({ name, whatsappHref }: { name: string; whatsappHref: string }) {
  return (
    <div className="match-card-contact-icons">
      <a className="match-card-icon-btn is-plain" href={whatsappHref} aria-label={`Message ${name} on WhatsApp`}>
        <WhatsAppIcon />
      </a>
    </div>
  );
}
