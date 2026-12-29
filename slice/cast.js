// The block regulars (design section 39). Invented people from the neighbourhood, written warm and funny,
// Weed Firm style: each joke comes from who they are, never from their race. `says` keys are the moods
// rules.reply() returns, so a buyer's reaction is the heat warning.
export const CAST = [
  { id: 'dre', tier: 'basic', name: 'Lil Dre', who: 'Corner kid, fourteen in his head, nineteen on paper.',
    line: 'yo. YO. lemme get {n}. i got money this time fr',
    says: { fair: 'bet bet bet. you a real one.', firm: 'damn ok inflation hit the block too huh',
      greedy: 'bro i gotta sell my jordans for that', over: 'nah that\'s crazy. i\'m telling my mom.' } },
  { id: 'kev', tier: 'basic', name: 'Kev the Barber', who: 'Cuts hair, hears everything, repeats most of it.',
    line: 'Ayo, shop\'s slow. Put me down for {n}. And tell your cousin his lineup is a crime.',
    says: { fair: 'That\'s fair. I\'ll give you a free edge-up. Don\'t tell nobody.', firm: 'Hm. I charge less for a fade, and a fade takes skill.',
      greedy: 'You lucky I like you. My chair, my rules, but your price, I guess.', over: 'Nah. I\'m telling the whole shop you got greedy. The WHOLE shop.' } },
  { id: 'mixtape', tier: 'basic', name: 'Lil Mixtape', who: 'Rapper. Has been "about to drop" since 2019.',
    line: 'Studio session tonight, I need {n} for the vibes. I\'ll put you in the credits.',
    says: { fair: 'Yessir. Track nine is about you now.', firm: 'Pricey. That\'s cool, that\'s cool, I\'ll write about it.',
      greedy: 'Bro I paid that with exposure money. You take exposure?', over: 'You know what, you just lost a feature.' } },
  { id: 'bev', tier: 'mid', name: 'Auntie Bev', who: 'On the porch since before the house was built. Knows your business.',
    line: 'Baby, come here. Bring me {n}. It\'s for my knees. Don\'t look at me like that.',
    says: { fair: 'Mm-hm. Your grandmother raised you right.', firm: 'Okay, Mr. Business. I see you.',
      greedy: 'Chile. I\'ll pay it. But I\'m telling your grandmother.', over: 'Get off my porch. Get OFF my porch.' } },
  { id: 'ray', tier: 'mid', name: 'OG Ray', who: 'Ran this block in \'94. Still tells you about it.',
    line: 'Young blood. Back in my day we didn\'t text. Bring me {n}, and some respect.',
    says: { fair: 'Respect. That\'s how it was done.', firm: 'In \'94 that was half that. But it ain\'t \'94.',
      greedy: 'Hmph. You got heart. Greedy heart, but heart.', over: 'I been doing this since before you was born. No.' } },
  { id: 'tasha', tier: 'high', name: 'Nurse Tasha', who: 'Night shift, twelve hours, zero patience.',
    line: 'I just did a double. {N}. Back door. Do NOT make me wait.',
    says: { fair: 'Thank you. Finally one thing today went right.', firm: 'Fine. I\'m too tired to argue.',
      greedy: 'I save lives for a living and you\'re robbing me. Fine. FINE.', over: 'Absolutely not. I\'ve seen what greed does to a person. Clinically.' } },
];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export function greeting(id, qty, unit) {
  const b = CAST.find(x => x.id === id), n = `${WORDS[qty] ?? qty} ${unit}`;
  return (b?.line ?? '').replaceAll('{n}', n).replaceAll('{N}', n[0].toUpperCase() + n.slice(1));
}
