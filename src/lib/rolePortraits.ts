// What you see when you use your ability (2026-12-18): your role's whole card
// drawing with its quote (components/RolePortrait.tsx). One entry per role.
//
// - `paper`: the drawing's own background colour, so it runs on over the whole
//   screen. Update it when a card's background changes.
// - `noArt`: only the quote, on `paper` (here the camp's colour). For the Vice
//   Worshipper and the Virtue Seeker, whose cards aren't the artist's yet
//   (Matthijs: "just show the quote without any image since the current images
//   for them are not good"). Once they're drawn: drop it and set `paper`.
// - `quote`: left out while a role has none; the drawing then stands alone.

export type RolePortrait = { paper: string; noArt?: boolean; quote?: string };

export const ROLE_PORTRAITS: Record<string, RolePortrait> = {
  murder: {
    paper: "rgb(152,146,86)",
    quote:
      "the community has no hatred nor animosity for the murderer: it imprisons or punishes him merely for the protection and security of others. It is not for the purpose of taking vengeance upon the murderer, but for the purpose of inflicting a punishment by which the community will be protected.",
  },
  empathy: {
    paper: "rgb(77,141,150)",
    quote:
      "Blessed is he who preferreth his brother before himself.",
  },
  intoxication: {
    paper: "rgb(112,20,21)",
    quote:
      "Alcohol consumeth the mind and causeth man to commit acts of absurdity",
  },
  justice: {
    paper: "rgb(35,120,123)",
    quote:
      "The purpose of justice is the appearance of unity among men",
  },
  envy: {
    paper: "rgb(238,174,174)",
    quote:
      "Jealousy consumeth the body and anger doth burn the liver: avoid these two as you would a lion.",
  },
  truthfulness: {
    paper: "rgb(88,138,191)",
    quote:
      "Truthfulness is the foundation of all human virtues",
  },
  torment: {
    paper: "rgb(124,133,164)",
    quote:
      "Lay not on any soul a load which ye would not wish to be laid upon you, and desire not for anyone the things ye would not desire for yourselves.",
  },
  vengeance: {
    paper: "rgb(89,104,85)",
    quote:
      "Should anyone give you a blow, return him not in kind. Should anyone heap abuse upon you, answer him not. If anyone would stab you, do not stab him; if anyone would wound you, wound him not.",
  },
  certainty: {
    paper: "rgb(190,235,255)",
    quote:
      "Think not the secrets of hearts are hidden, nay, know ye of a certainty that in clear characters they are engraved and are openly manifest in the holy Presence.",
  },
  sacrifice: {
    paper: "rgb(164,208,233)",
    quote:
      "When you look at the tree, you will realize that the perfections, blessings, properties and beauty of the seed have become manifest in the branches, twigs, blossoms and fruit; consequently, the seed has sacrificed itself to the tree. Had it not done so, the tree would not have come into existence.",
  },
  vice_worshipper: {
    paper: "radial-gradient(circle at 50% 42%, #5c0419, #24020b 75%)",
    noArt: true,
    quote:
      "Be fair in your judgement. Every good thing is of God, and every evil thing is from yourselves.",
  },
  virtue_seeker: {
    paper: "radial-gradient(circle at 50% 42%, #0b0b63, #05052a 75%)",
    noArt: true,
    quote:
      "Let each morn be better than its eve and each morrow richer than its yesterday. Man’s merit lieth in service and virtue and not in the pageantry of wealth and riches.",
  },
  wrath: {
    paper: "rgb(178,47,37)",
    quote:
      "The individual must be educated to such a high degree that he would rather have his throat cut than tell a lie, and would think it easier to be slashed with a sword or pierced with a spear than to utter calumny or be carried away by wrath.",
  },
  love: {
    paper: "rgb(87,98,128)",
    quote:
      "Ye must show forth tenderness and love to every human being, even to your enemies, and welcome them all with unalloyed friendship, good cheer, and loving-kindness.",
  },
  gambling: {
    paper: "rgb(213,141,117)",
    quote:
      "If a person gambles he will lose his money. All these sufferings are caused by the man himself, it is quite clear therefore that certain sorrows are the result of our own deeds.",
  },
  determination: {
    paper: "rgb(183,232,237)",
    quote:
      "Have determination to carry the decision through. Many fail here. The decision, budding into determination, is blighted and instead becomes a wish or a vague longing. When determination is born, immediately take the next step.",
  },
  fanaticism: {
    paper: "rgb(192,144,140)",
    quote:
      "prejudice and fanaticism—whether sectarian, denominational, patriotic or political—are destructive to the foundation of human solidarity; therefore, man should release himself from such bonds in order that the oneness of the world of humanity may become manifest.",
  },
  generosity: {
    paper: "rgb(43,58,99)",
    quote:
      "We must be like the fountain or spring that is continually emptying itself of all that it has and is continually being refilled from an invisible source. To be continually giving out for the good of our fellows undeterred by fear of poverty and reliant on the unfailing bounty of the Source of all wealth and all good—this is the secret of right living",
  },
  pride: {
    paper: "rgb(254,122,74)",
    quote:
      "He must never seek to exalt himself above any one, must wash away from the tablet of his heart every trace of pride and vain-glory, must cling unto patience and resignation, observe silence and refrain from idle talk",
  },
  diligence: {
    paper: "rgb(150,222,219)",
    quote:
      "It behoveth the craftsmen of the world at each moment to offer a thousand tokens of gratitude at the Sacred Threshold, and to exert their highest endeavour and diligently pursue their professions so that their efforts may produce that which will manifest the greatest beauty and perfection before the eyes of all men.",
  },
  greed: {
    paper: "rgb(127,33,33)",
    quote:
      "Why, then, exhibit such greed in amassing the treasures of the earth, when your days are numbered and your chance is well-nigh lost?",
  },
  sociability: {
    paper: "rgb(169,206,235)",
    quote:
      "Call none a stranger; think none to be your foe. Be ye as if all men were your close kin and honoured friends.",
  },
  game_master: {
    paper: "rgb(0,0,0)",
    quote:
      "Some games are innocent, and if pursued for pastime there is no harm. But there is danger that pastime may degenerate into waste of time.",
  },
  wandering_soul: {
    paper: "rgb(0,0,0)",
    quote:
      "Be not content with the ease of a passing day, and deprive not thyself of everlasting rest.",
  },
};
