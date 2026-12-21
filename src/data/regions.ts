export const COUNTRY_DIAL_CODES: Array<{
  isoCode: string;
  label: string;
  dialCode: string;
  flag: string;
  nationalDigits: number;
  placeholder: string;
}> = [
  {
    isoCode: 'NG',
    label: 'Nigeria',
    dialCode: '+234',
    flag: 'NG',
    nationalDigits: 10,
    placeholder: '803 123 4567',
  },
  {
    isoCode: 'GH',
    label: 'Ghana',
    dialCode: '+233',
    flag: 'GH',
    nationalDigits: 9,
    placeholder: '24 123 4567',
  },
];

// All 36 Nigerian states + FCT with major LGAs for accurate GIG Logistics routing
export const NIGERIA_STATES_LGAS: Record<string, string[]> = {
  Lagos: [
    'Eti-Osa (Lekki / VI / Ikoyi)',
    'Ikeja',
    'Alimosho',
    'Surulere',
    'Kosofe (Gbagada / Ketu / Ogudu)',
    'Lagos Mainland (Yaba / Ebute Metta)',
    'Lagos Island',
    'Oshodi-Isolo',
    'Amuwo-Odofin (Festac)',
    'Ikorodu',
    'Ojo',
    'Agege',
    'Ifako-Ijaiye',
    'Mushin',
    'Shomolu',
    'Apapa',
    'Badagry',
    'Epe',
    'Ibeju-Lekki',
    'Ajeromi-Ifelodun',
  ],
  'Abuja (FCT)': [
    'AMAC (Wuse / Maitama / Garki / Asokoro)',
    'Gwarinpa / Life Camp',
    'Lugbe / Airport Road',
    'Bwari / Kubwa',
    'Gwagwalada',
    'Kuje',
    'Kwali',
    'Abaji',
  ],
  Abia: ['Umuahia North', 'Umuahia South', 'Aba North', 'Aba South', 'Osisioma', 'Ohafia'],
  Adamawa: ['Yola North', 'Yola South', 'Mubi North', 'Mubi South', 'Numan', 'Girei'],
  'Akwa Ibom': ['Uyo', 'Eket', 'Ikot Ekpene', 'Oron', 'Ibesikpo Asutan', 'Abak'],
  Anambra: ['Awka South', 'Awka North', 'Onitsha North', 'Onitsha South', 'Nnewi North', 'Idemili North'],
  Bauchi: ['Bauchi', 'Azare (Katagum)', 'Misau', 'Jama’are', 'Toro'],
  Bayelsa: ['Yenagoa', 'Ogbia', 'Sagbama', 'Brass', 'Nembe'],
  Benue: ['Makurdi', 'Gboko', 'Otukpo', 'Katsina-Ala', 'Vandekiya'],
  Borno: ['Maiduguri', 'Jere', 'Biu', 'Bama', 'Konduga'],
  'Cross River': ['Calabar Municipal', 'Calabar South', 'Ogoja', 'Ikom', 'Obudu'],
  Delta: ['Warri South', 'Uvwie (Effurun)', 'Oshimili South (Asaba)', 'Sapele', 'Ughelli North', 'Ika South (Agbor)'],
  Ebonyi: ['Abakaliki', 'Ezza North', 'Afikpo North', 'Ikwo'],
  Edo: ['Oredo (Benin City)', 'Egor', 'Ikpoba Okha', 'Etsako West (Auchi)', 'Esan West (Ekpoma)'],
  Ekiti: ['Ado Ekiti', 'Ikole', 'Ijero', 'Ikere', 'Oye'],
  Enugu: ['Enugu North', 'Enugu South', 'Enugu East', 'Nsukka', 'Udi', 'Oji River'],
  Gombe: ['Gombe', 'Akko', 'Kaltungo', 'Billiri', 'Dukku'],
  Imo: ['Owerri Municipal', 'Owerri North', 'Owerri West', 'Orlu', 'Okigwe'],
  Jigawa: ['Dutse', 'Hadejia', 'Gumel', 'Kazaure', 'Birnin Kudu'],
  Kaduna: ['Kaduna North', 'Kaduna South', 'Chikun', 'Igabi', 'Zaria', 'Sabon Gari'],
  Kano: ['Kano Municipal', 'Nassarawa', 'Tarauni', 'Fagge', 'Gwale', 'Dala', 'Kumbotso'],
  Katsina: ['Katsina', 'Funtua', 'Daura', 'Malumfashi', 'Dutsin-Ma'],
  Kebbi: ['Birnin Kebbi', 'Argungu', 'Zuru', 'Yauri'],
  Kogi: ['Lokoja', 'Okene', 'Idah', 'Kabba/Bunu', 'Ankpa'],
  Kwara: ['Ilorin West', 'Ilorin East', 'Ilorin South', 'Offa', 'Omu-Aran'],
  Nasarawa: ['Lafia', 'Keffi', 'Karu (Mararaba)', 'Akwanga'],
  Niger: ['Chanchaga (Minna)', 'Suleja', 'Bida', 'Kontagora', 'Bosso'],
  Ogun: ['Abeokuta South', 'Abeokuta North', 'Ado-Odo/Ota', 'Sagamu', 'Ijebu Ode', 'Ifo', 'Obafemi Owode (Mowe)'],
  Ondo: ['Akure South', 'Akure North', 'Ondo West', 'Owo', 'Okitipupa'],
  Osun: ['Osogbo', 'Olorunda', 'Ife Central', 'Ilesa East', 'Ede North', 'Iwo'],
  Oyo: ['Ibadan North', 'Ibadan South-West', 'Ibadan North-East', 'Egbeda', 'Akinyele', 'Ogbomosho North', 'Oyo East'],
  Plateau: ['Jos North', 'Jos South', 'Barkin Ladi', 'Pankshin', 'Shendam'],
  Rivers: ['Port Harcourt', 'Obio/Akpor', 'Eleme', 'Ikwerre', 'Oyigbo', 'Bonny'],
  Sokoto: ['Sokoto North', 'Sokoto South', 'Wamakko', 'Tambuwal'],
  Taraba: ['Jalingo', 'Wukari', 'Takum', 'Bali'],
  Yobe: ['Damaturu', 'Potiskum', 'Gashua', 'Nguru'],
  Zamfara: ['Gusau', 'Kaura Namoda', 'Talata Mafara', 'Anka'],
};

// All 16 official regions of Ghana with major cities/districts
export const GHANA_REGIONS_DISTRICTS: Record<string, string[]> = {
  'Greater Accra': ['Accra Metropolitan', 'Tema Metropolitan', 'East Legon / Ayawaso West', 'Spintex / Ledzokuku', 'Ga East (Madina)', 'Ga West (Amasaman)', 'Ga South (Kasoa/Weija)', 'Osu / Korle Klottey', 'Airport Residential'],
  Ashanti: ['Kumasi Metropolitan', 'Oforikrom', 'Asokwa', 'Suame', 'Obuasi', 'Ejisu', 'Konongo'],
  Western: ['Sekondi-Takoradi', 'Tarkwa-Nsuaem', 'Axim', 'Shama'],
  'Western North': ['Sefwi Wiawso', 'Bibiani-Anhwiaso-Bekwai', 'Enchi'],
  Eastern: ['Koforidua (New Juaben)', 'Nsawam-Adoagyiri', 'Suhum', 'Nkawkaw', 'Akosombo'],
  Central: ['Cape Coast', 'Kasoa (Awutu Senya East)', 'Winneba', 'Mankessim', 'Elmina'],
  Northern: ['Tamale Metropolitan', 'Sagnarigu', 'Yendi', 'Savelugu'],
  Savannah: ['Damongo', 'Bole', 'Salaga'],
  'North East': ['Nalerigu', 'Walewale'],
  Volta: ['Ho Municipal', 'Hohoe', 'Keta', 'Kpando', 'Aflao (Ketu South)'],
  Oti: ['Dambai', 'Jasikan', 'Kadjebi', 'Nkwanta'],
  Bono: ['Sunyani', 'Berekum', 'Dormaa Ahenkro'],
  'Bono East': ['Techiman', 'Kintampo', 'Nkoranza'],
  Ahafo: ['Goaso', 'Bechem', 'Kenyasi'],
  'Upper East': ['Bolgatanga', 'Bawku', 'Navrongo'],
  'Upper West': ['Wa Municipal', 'Lawra', 'Tumu'],
};

export function normalizePhoneWithDialCode(dialCode: string, localInput: string): string {
  const digitsOnly = localInput.replace(/[^\d]/g, '');
  const dialDigits = dialCode.replace(/[^\d]/g, '');
  // Remove leading dial code if user pasted full international number
  let national = digitsOnly.startsWith(dialDigits)
    ? digitsOnly.slice(dialDigits.length)
    : digitsOnly;
  // Auto-strip leading zero(s) commonly typed in NG/GH local numbers
  national = national.replace(/^0+/, '');
  return national ? `${dialCode}${national}` : '';
}

export function isValidLocalPhone(dialCode: string, localInput: string): boolean {
  const meta = COUNTRY_DIAL_CODES.find((c) => c.dialCode === dialCode);
  const full = normalizePhoneWithDialCode(dialCode, localInput);
  const national = full.slice(dialCode.length);
  if (!meta) return national.length >= 7 && national.length <= 13;
  // Allow +/- 1 digit flexibility for older SIM ranges
  return national.length >= meta.nationalDigits - 1 && national.length <= meta.nationalDigits + 1;
}

export function isValidGhanaPostGps(value: string): boolean {
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return false;
  return /^[A-Z]{2}-\d{3,4}-\d{4}$/.test(trimmed);
}

export function getStatesForCountry(isoCode: string, fallbackRegions: string[]): string[] {
  if (isoCode === 'NG') return Object.keys(NIGERIA_STATES_LGAS);
  if (isoCode === 'GH') return Object.keys(GHANA_REGIONS_DISTRICTS);
  return fallbackRegions;
}

export function getSubRegionsForState(isoCode: string, stateRegion: string): string[] {
  if (isoCode === 'NG') return NIGERIA_STATES_LGAS[stateRegion] ?? [];
  if (isoCode === 'GH') return GHANA_REGIONS_DISTRICTS[stateRegion] ?? [];
  return [];
}
