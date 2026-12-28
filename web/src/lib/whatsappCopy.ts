import type { Lang } from './i18n'

export interface WhatsAppCopy {
  fab: string
  ctaReport: string
  eyebrow: string
  title: string
  intro: string
  close: string
  eventTitle: string
  eventText: string
  checklistTitle: string
  checklist: string[]
  whatsappCta: string
  whatsappNote: string
  contactsTitle: string
  contactsText: string
  instagramCta: string
  privacyNote: string
  privacyLink: string
}

/* Testi del pannello WhatsApp/contatti in un posto solo, quattro lingue.
 * Il componente li rende dentro data-no-translate. */
export const WHATSAPP_COPY: Record<Lang, WhatsAppCopy> = {
  it: {
    fab: 'Segnala',
    ctaReport: 'Segnala su WhatsApp',
    eyebrow: 'Segnalazioni e contatti',
    title: 'Segnala una festa o scrivici',
    intro: 'Hai visto una sagra, una locandina o una festa che manca dal cartellone? Vuoi segnalare un errore o chiedere un contatto? Scrivici su WhatsApp o Instagram.',
    close: 'Chiudi',
    eventTitle: 'Segnala una festa su WhatsApp',
    eventText: 'Entra nel gruppo ufficiale YammIT! e scrivi un messaggio: lo leggono gli amministratori del cartellone.',
    checklistTitle: 'Cosa scrivere',
    checklist: [
      'Nome della festa o sagra',
      'Date e orari, se li conosci',
      'Paese e piazza, scritti per esteso',
      'Locandina, foto o programma se ce l’hai',
      'Link o pagina per informazioni',
    ],
    whatsappCta: 'Apri WhatsApp',
    whatsappNote: 'Si apre il gruppo community YammIT! su WhatsApp.',
    contactsTitle: 'Altri contatti',
    contactsText: 'Per correzioni, rimozione di una locandina, privacy o semplici informazioni puoi scriverci in direct su Instagram.',
    instagramCta: 'Scrivici su Instagram',
    privacyNote: 'Per richieste privacy puoi usare anche i canali ufficiali indicati nell’informativa.',
    privacyLink: 'Apri Privacy',
  },
  en: {
    fab: 'Report',
    ctaReport: 'Report on WhatsApp',
    eyebrow: 'Reports and contacts',
    title: 'Report a festival or contact us',
    intro: 'Spotted a festival, poster or event missing from the board? Want to report a mistake or ask for a contact? Message us on WhatsApp or Instagram.',
    close: 'Close',
    eventTitle: 'Report a festival on WhatsApp',
    eventText: 'Join the official YammIT! group and send a message: the board administrators read it.',
    checklistTitle: 'What to write',
    checklist: [
      'Festival or event name',
      'Dates and times, if you know them',
      'Town and square, written in full',
      'Poster, photo or programme if you have one',
      'Link or page for more information',
    ],
    whatsappCta: 'Open WhatsApp',
    whatsappNote: 'Opens the YammIT! community group on WhatsApp.',
    contactsTitle: 'Other contacts',
    contactsText: 'For corrections, poster removals, privacy requests or general information, message us on Instagram.',
    instagramCta: 'Message us on Instagram',
    privacyNote: 'For privacy requests you can also use the official channels listed in our privacy notice.',
    privacyLink: 'Open Privacy',
  },
  es: {
    fab: 'Avisa',
    ctaReport: 'Avisa por WhatsApp',
    eyebrow: 'Avisos y contactos',
    title: 'Avisa de una fiesta o escríbenos',
    intro: '¿Has visto una fiesta, un cartel o una celebración que falta en el tablón? ¿Quieres avisar de un error o pedir un contacto? Escríbenos por WhatsApp o Instagram.',
    close: 'Cerrar',
    eventTitle: 'Avisa de una fiesta por WhatsApp',
    eventText: 'Entra en el grupo oficial de YammIT! y envía un mensaje: lo leen los administradores del tablón.',
    checklistTitle: 'Qué escribir',
    checklist: [
      'Nombre de la fiesta o verbena',
      'Fechas y horarios, si los sabes',
      'Pueblo y plaza, escritos completos',
      'Cartel, foto o programa si lo tienes',
      'Enlace o página para más información',
    ],
    whatsappCta: 'Abrir WhatsApp',
    whatsappNote: 'Se abre el grupo comunitario de YammIT! en WhatsApp.',
    contactsTitle: 'Otros contactos',
    contactsText: 'Para correcciones, retirada de un cartel, privacidad o información general, escríbenos por mensaje directo en Instagram.',
    instagramCta: 'Escríbenos por Instagram',
    privacyNote: 'Para solicitudes de privacidad también puedes usar los canales oficiales indicados en la política de privacidad.',
    privacyLink: 'Abrir Privacidad',
  },
  pt: {
    fab: 'Assinala',
    ctaReport: 'Assinala no WhatsApp',
    eyebrow: 'Assinalações e contactos',
    title: 'Assinala uma festa ou fala connosco',
    intro: 'Viste uma festa, um cartaz ou uma celebração que falta no painel? Queres assinalar um erro ou pedir um contacto? Escreve-nos no WhatsApp ou no Instagram.',
    close: 'Fechar',
    eventTitle: 'Assinala uma festa no WhatsApp',
    eventText: 'Entra no grupo oficial do YammIT! e envia uma mensagem: os administradores do painel leem-na.',
    checklistTitle: 'O que escrever',
    checklist: [
      'Nome da festa ou romaria',
      'Datas e horários, se os souberes',
      'Localidade e praça, escritas por extenso',
      'Cartaz, foto ou programa se tiveres',
      'Ligação ou página para mais informações',
    ],
    whatsappCta: 'Abrir o WhatsApp',
    whatsappNote: 'Abre o grupo comunitário do YammIT! no WhatsApp.',
    contactsTitle: 'Outros contactos',
    contactsText: 'Para correções, remoção de um cartaz, privacidade ou informações gerais, envia-nos mensagem direta no Instagram.',
    instagramCta: 'Escreve-nos no Instagram',
    privacyNote: 'Para pedidos de privacidade podes também usar os canais oficiais indicados na política de privacidade.',
    privacyLink: 'Abrir Privacidade',
  },
}
