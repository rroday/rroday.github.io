"use strict";
/* Elora's starting sheet and the monk rules (2014 Player's Handbook, Way of the Astral Self).
   After the first visit, her saved sheet wins; DEFAULTS only fills in what is missing. */
const DEFAULTS = {
  rev: 2,
  name: "Elora Adna", kin: "Half-elf", level: 7,
  str: 15, dex: 18, con: 14, int: 16, wis: 16, cha: 13,
  hpMax: 50, hp: 50, temp: 0, ki: 7, hd: 7, deathS: 0, deathF: 0,
  acBonus: 0, attackBonus: 0, saveBonus: 0, speedBonus: 0,
  arms: false, bless: false, inspired: false,
  profs: ["Athletics", "Acrobatics", "Religion", "Survival"],
  weapons: [
    { id: "dagger", name: "Dagger", die: "monk", bonus: 0, about: "Finesse, thrown 20/60 ft. Strapped to her inner thigh." },
    { id: "darts", name: "Darts", die: "1d4", bonus: 0, about: "Thrown 20/60 ft. She carries 7." },
    { id: "staff", name: "Staff of Flowers", die: "monk", bonus: 0, about: "Counts as a quarterstaff, so it is a monk weapon." }
  ],
  staff: 10, flowers: "",
  gold: "26.1", valuables: "Jewels worth 5 gold",
  pack: "Bag of Holding (up to 500 lb, 64 cubic ft)\nStaff of Flowers (10 charges)\nDagger\n7 darts\nHer mother's string bracelet, braided into her hair",
  languages: "Common, Elvish, Dwarvish",
  party: "Mercutio Q'ssaint\nReyna Lightfoot\nZachariah Flatfoot\nKayrea Frodorim, and Bernard\nMaviel O'Ruiarc",
  people: "The landlady of the tavern she lives above, and the landlady's cat\nThe little half-elf girl in the village she brings food to\nKrast Fischer: a client who has sent goons after her twice",
  personality: "Brutally honest and somewhat taciturn. Stubborn, slow to trust, and will not be underpaid.",
  ideals: "Money and family",
  bonds: "Lucy, short for Lucifer, her phoenix. She would die for him.",
  flaws: "Missing her left arm. Open to attacks from that side.",
  fears: "Falling into holes, dark tunnels, and dying alone",
  goals: "Find her parents\nTake down the circus, or the thieves who sold her to it",
  looks: "Braided auburn hair with a section woven in blue and gold string, piercing blue eyes, pale skin, muscular, average height. Long leather robes with pants underneath.",
  story: "Stolen at age 4 by the Legion of the Crooked and sold to a circus, where she became an acrobat. She hid away enough money to leave at 27, and has worked as muscle for hire since. She is 37, reads history in her downtime, and is looking for her parents.",
  extra: "",
  journal: []
};
const ABILITIES = [["str", "Strength", ["Athletics"]], ["dex", "Dexterity", ["Acrobatics", "Sleight of Hand", "Stealth"]],
  ["con", "Constitution", []], ["int", "Intelligence", ["Arcana", "History", "Investigation", "Nature", "Religion"]],
  ["wis", "Wisdom", ["Animal Handling", "Insight", "Medicine", "Perception", "Survival"]],
  ["cha", "Charisma", ["Deception", "Intimidation", "Performance", "Persuasion"]]];
const step = (lvl, table) => table.filter(([at]) => lvl >= at).pop()[1];
const RULES = {
  mod: n => Math.floor((n - 10) / 2),
  prof: l => 2 + Math.floor((l - 1) / 4),
  die: l => step(l, [[1, 4], [5, 6], [11, 8], [17, 10]]),
  fast: l => step(l, [[1, 0], [2, 10], [6, 15], [10, 20], [14, 25], [18, 30]])
};
/* [level, name, what it does]. The function gets the worked-out numbers for her current level. */
const FEATURES = [
  [1, "Darkvision", () => "Sees 60 ft in the dark, in shades of gray."],
  [1, "Fey Ancestry", () => "Advantage on saves against being charmed. Magic can't put her to sleep."],
  [1, "Unarmored Defense", () => "Without armor or a shield, AC is 10 + Dexterity + Wisdom."],
  [1, "Martial Arts", c => `Unarmed strikes and monk weapons use Dexterity and a d${c.die}. After the Attack action with one, make one unarmed strike as a bonus action.`],
  [2, "Ki", c => `${c.level} points, back after a short or long rest. Her ki save DC is ${c.dc}.`],
  [2, "Unarmored Movement", c => `Speed goes up by ${c.fast} ft without armor or a shield.`],
  [3, "Deflect Missiles", c => `Reaction when a ranged weapon hits her: cut the damage by 1d10 + ${c.dex + c.level}. If that brings it to 0 she catches it, and can throw it back for 1 ki. It takes a free hand.`],
  [3, "Arms of the Astral Self", c => `Bonus action, 1 ki, 10 minutes. When they appear, creatures she chooses within 10 ft make a DC ${c.dc} Dexterity save or take 2d${c.die} force. The arms use Wisdom for Strength checks and saves, and can make unarmed strikes with 5 ft more reach and force damage.`],
  [4, "Slow Fall", c => `Reaction: take ${c.level * 5} less falling damage.`],
  [4, "Ability score improvement", () => "Two points to spend, or a feat."],
  [5, "Extra Attack", () => "Two attacks when she takes the Attack action."],
  [5, "Stunning Strike", c => `When she hits with a melee weapon attack, spend 1 ki. The target makes a DC ${c.dc} Constitution save or is stunned until the end of her next turn.`],
  [6, "Visage of the Astral Self", () => "Bonus action, 1 ki, 10 minutes. Sees 120 ft in any darkness, has advantage on Insight and Intimidation, and can whisper to one creature or be heard across 600 ft."],
  [6, "Ki-Empowered Strikes", () => "Her unarmed strikes count as magical."],
  [7, "Evasion", () => "On Dexterity saves for half damage: none if she passes, half if she fails."],
  [7, "Stillness of Mind", () => "Action: end one effect charming or frightening her."],
  [8, "Ability score improvement", () => "Two points to spend, or a feat."],
  [9, "Unarmored Movement", () => "On her turn she can run up walls and across liquids."],
  [10, "Purity of Body", () => "Immune to disease and poison."],
  [11, "Body of the Astral Self", c => `With arms and visage out: reaction to cut acid, cold, fire, force, lightning, or thunder damage by 1d10 + ${c.wis}, and once a turn her astral arms deal an extra d${c.die}.`],
  [12, "Ability score improvement", () => "Two points to spend, or a feat."],
  [13, "Tongue of the Sun and Moon", () => "Understands all spoken languages, and is understood by anything that speaks one."],
  [14, "Diamond Soul", () => "Proficient in every saving throw. Spend 1 ki to reroll a failed one."],
  [15, "Timeless Body", () => "No frailty of old age, and no need for food or water."],
  [16, "Ability score improvement", () => "Two points to spend, or a feat."],
  [17, "Awakened Astral Self", () => "Bonus action, 5 ki, 10 minutes: arms, visage, and body all at once, +2 AC, and three attacks with the arms instead of two."],
  [18, "Empty Body", () => "Action, 4 ki: invisible for 1 minute, and resistant to everything but force damage. Or 8 ki to cast astral projection on herself."],
  [19, "Ability score improvement", () => "Two points to spend, or a feat."],
  [20, "Perfect Self", () => "If she rolls initiative with no ki, she gets 4 points."]
];
