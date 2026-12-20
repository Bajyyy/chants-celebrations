const noisy = '93160 Noisy-le-Grand';
const noisyContact = { name: 'Secrétariat de la paroisse de Noisy-le-Grand', phone: '01 43 03 30 52', email: 'secretariat@catho-noisylegrand.fr' };

export const churches = [
  { id: 'saint-sulpice', name: 'Église Saint-Sulpice et Notre-Dame', street: '2 rue de l’Église', city: noisy, sunday: ['8 h 30', '11 h'], sound: null, contact: noisyContact },
  { id: 'saint-paul', name: 'Église Saint-Paul-des-Nations', street: '15 place Georges-Pompidou', city: noisy, sunday: ['11 h 15'], sound: null, contact: noisyContact },
  { id: 'saint-martin', name: 'Église Saint-Martin-du-Champy', street: '26 allée du Bataillon-Hildevert', city: noisy, sunday: ['9 h 30', '18 h 30'], sound: null, contact: noisyContact },
  { id: 'notre-dame-lourdes', name: 'Église Notre-Dame-de-Lourdes', street: '22 bis rue Rouget-de-l’Isle', city: noisy, sunday: ['9 h 30'], sound: null, contact: noisyContact },
  { id: 'sainte-therese', name: 'Église Sainte-Thérèse', street: '2 avenue Gabriel-Péri', city: noisy, sunday: ['11 h'], sound: null, contact: noisyContact },
  { id: 'saint-arnoult', name: 'Église Saint-Arnoult', street: '1 rue de la Ferme', city: '93460 Gournay-sur-Marne', sunday: ['11 h'], sound: null, contact: { name: 'Accueil de la paroisse Saint-Arnoult', phone: '01 43 05 36 97', email: 'paroissesaintarnoult@gmail.com' } }
];
