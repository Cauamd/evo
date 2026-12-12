export const EVO_CONTACT = {
  whatsapp: "5514991121573",
  whatsappLabel: "(14) 99112-1573",
  email: "evo.com.br@gmail.com",
  instagram: "@evo_sistemas",
  instagramUrl: "https://instagram.com/evo_sistemas",
};

export function evoWhatsApp(message: string) {
  return `https://wa.me/${EVO_CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}
