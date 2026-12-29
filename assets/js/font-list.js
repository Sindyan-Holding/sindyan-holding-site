// The Google Fonts that can be chosen in the dashboard. Shared by the dashboard, the build and the publish service.
(function (out) {
  out.ROLES = {
    en: { title: 'English text and headings', use: 'Menus, headings, paragraphs and buttons on the English site', fonts: ['Inter', 'Manrope', 'DM Sans', 'Work Sans', 'IBM Plex Sans', 'Source Sans 3', 'Nunito Sans', 'Open Sans', 'Roboto', 'Lato', 'Montserrat', 'Poppins', 'Outfit', 'Figtree', 'Urbanist', 'Libre Franklin', 'Mulish'] },
    enAccent: { title: 'English accent word', use: 'The one slanted word in a heading', italic: true, fonts: ['Instrument Serif', 'Playfair Display', 'Cormorant Garamond', 'Fraunces', 'Libre Baskerville', 'EB Garamond', 'Lora', 'DM Serif Display', 'Libre Caslon Text', 'Newsreader'] },
    ar: { title: 'Arabic text and headings', use: 'Menus, headings, paragraphs and buttons on the Arabic site', rtl: true, fonts: ['IBM Plex Sans Arabic', 'Cairo', 'Tajawal', 'Almarai', 'Noto Sans Arabic', 'Noto Kufi Arabic', 'Readex Pro', 'Alexandria', 'Changa', 'El Messiri'] },
    arAccent: { title: 'Arabic accent word', use: 'The one highlighted word in an Arabic heading', rtl: true, fonts: ['Aref Ruqaa', 'Amiri', 'Noto Naskh Arabic', 'Reem Kufi', 'Lateef', 'Scheherazade New', 'Marhey', 'Rakkas'] }
  };
  // the fonts the website was designed with
  out.DEFAULTS = { en: 'Inter', enAccent: 'Instrument Serif', ar: 'IBM Plex Sans Arabic', arAccent: 'Aref Ruqaa' };
  // only names from the lists are ever accepted
  out.clean = (chosen) => Object.fromEntries(Object.keys(out.ROLES).map((k) => [k, out.ROLES[k].fonts.includes(chosen && chosen[k]) ? chosen[k] : out.DEFAULTS[k]]));
  out.url = (names) => 'https://fonts.googleapis.com/css?family=' + names.map((n) => n.replace(/ /g, '+') + ':400,400italic,500,600,700').join('|') + '&display=swap';
})(typeof module !== 'undefined' ? module.exports : (window.FONTS = {}));
