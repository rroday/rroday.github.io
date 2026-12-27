// The movie list. One movie per line:
// title | year | length | director | cinematographer | what to look for | where it might stream | scare warning
// A line starting with "## " opens a priority tier, "# " opens a genre inside it (then "| ticket color").
const MOVIE_LIST = `
## Start here
# Crime | salmon
The Shawshank Redemption | 1994 | 2h 22m | Frank Darabont | Roger Deakins | Cold gray stone, so any warm light means something. | Viaplay, Strim, Filmoteket |
The Godfather | 1972 | 2h 55m | Francis Ford Coppola | Gordon Willis | Lit from above so eyes disappear into shadow. Very daring in 1972. | SkyShowtime, Strim |
Pulp Fiction | 1994 | 2h 34m | Quentin Tarantino | Andrzej Sekuła | The story is told out of order. Notice what that does to the ending. | |
Goodfellas | 1990 | 2h 25m | Martin Scorsese | Michael Ballhaus | One unbroken shot takes you through the back door of the Copacabana. | |
The Usual Suspects | 1995 | 1h 46m | Bryan Singer | Newton Thomas Sigel | The lineup scene kept cracking the actors up, and those takes are in the movie. | |
Reservoir Dogs | 1992 | 1h 39m | Quentin Tarantino | Andrzej Sekuła | A heist movie that never shows you the heist. | |
Scarface | 1983 | 2h 50m | Brian De Palma | John A. Alonzo | Pastel Miami excess. It rewrote how gangsters look in pop culture. | |
# Action and adventure | gold
The Good, the Bad and the Ugly | 1966 | 2h 41m | Sergio Leone | Tonino Delli Colli | Huge landscapes cut against enormous close-ups. Tarantino's homework. | |
Seven Samurai | 1954 | 3h 27m | Akira Kurosawa | Asakazu Nakai | The template for every team-assembles movie. Watch the weather. | |
Terminator 2: Judgment Day | 1991 | 2h 17m | James Cameron | Adam Greenberg | Early computer effects that hold up because they are used sparingly. | |
The Terminator | 1984 | 1h 47m | James Cameron | Adam Greenberg | Cheap, dark, and relentless. Steel-blue night light hides the budget. | |
Top Gun | 1986 | 1h 50m | Tony Scott | Jeffrey Kimball | Sunsets, silhouettes, and sweat. Watch this one before Maverick. | |
# Comedy | mint
Dr. Strangelove | 1964 | 1h 35m | Stanley Kubrick | Gilbert Taylor | Peter Sellers plays three people. Look at the War Room set. | |
The Big Lebowski | 1998 | 1h 57m | Joel and Ethan Coen | Roger Deakins | A noir detective plot handed to the least qualified man in Los Angeles. | |
# Drama | buff
Fight Club | 1999 | 2h 19m | David Fincher | Jeff Cronenweth | Sickly greens, deep shadow, and a few frames you may think you imagined. | |
The Green Mile | 1999 | 3h 09m | Frank Darabont | David Tattersall | Same writer and director as Shawshank: Stephen King, then Darabont. | |
Parasite | 2019 | 2h 12m | Bong Joon-ho | Hong Kyung-pyo | Count the stairs, and who is going up or down them. | |
American Beauty | 1999 | 2h 02m | Sam Mendes | Conrad L. Hall | Track where the color red turns up. | |
Taxi Driver | 1976 | 1h 54m | Martin Scorsese | Michael Chapman | New York as a fever dream: steam, neon, and wet streets. | |
Rocky | 1976 | 2h | John G. Avildsen | James Crabe | The steps run is an early showcase for the Steadicam. | |
# Sci-fi | sage
Blade Runner | 1982 | 1h 57m | Ridley Scott | Jordan Cronenweth | Shafts of light through smoke. Most sci-fi cities since are copies. | Prime Video |
# Mystery and suspense | lilac
Se7en | 1995 | 2h 07m | David Fincher | Darius Khondji | Rain, flashlights, and very black blacks. | | Heavy dread and grisly crime scenes
The Silence of the Lambs | 1991 | 1h 58m | Jonathan Demme | Tak Fujimoto | Men look straight into the lens at her, so they look at you too. | | Heavy dread, tense finale in the dark
The Prestige | 2006 | 2h 10m | Christopher Nolan | Wally Pfister | It explains its own trick in the first few minutes. | Netflix |
Memento | 2000 | 1h 53m | Christopher Nolan | Wally Pfister | Color scenes run backward, black-and-white scenes run forward. | |
# War and history | kraft
Apocalypse Now | 1979 | 2h 27m | Francis Ford Coppola | Vittorio Storaro | It gets darker, stranger, and more colorful the further upriver you go. | |
Braveheart | 1995 | 2h 58m | Mel Gibson | John Toll | Bad history, very influential battle scenes. | |
# Musicals | coral
Singin' in the Rain | 1952 | 1h 43m | Stanley Donen and Gene Kelly | Harold Rosson | A movie about movies learning to talk. Dances shown head to toe. | |

## Next up
# Crime | salmon
Casino | 1995 | 2h 58m | Martin Scorsese | Robert Richardson | Hot light from straight overhead, and De Niro's suits. | |
Catch Me If You Can | 2002 | 2h 21m | Steven Spielberg | Janusz Kamiński | Bright, glossy 60s color that cools whenever the con stops being fun. | |
Jackie Brown | 1997 | 2h 34m | Quentin Tarantino | Guillermo Navarro | The money exchange plays out from more than one point of view. | |
# Action and adventure | gold
Top Gun: Maverick | 2022 | 2h 10m | Joseph Kosinski | Claudio Miranda | Cameras inside real cockpits. Those faces are under real g-force. | SkyShowtime |
Kill Bill: Vol. 1 | 2003 | 1h 51m | Quentin Tarantino | Robert Richardson | Samurai films, anime, and black-and-white in one movie. | |
Kill Bill: Vol. 2 | 2004 | 2h 17m | Quentin Tarantino | Robert Richardson | The spaghetti western half. Slower, dustier, more talk. | |
Speed | 1994 | 1h 56m | Jan de Bont | Andrzej Bartkowiak | De Bont was the cinematographer on Die Hard before he directed this. | |
# Comedy | mint
This Is Spinal Tap | 1984 | 1h 22m | Rob Reiner | Peter Smokler | Mostly improvised, and the mockumentary playbook ever since. | |
Office Space | 1999 | 1h 29m | Mike Judge | Tim Suhrstedt | Flat light and beige cubicles, on purpose. | |
Dazed and Confused | 1993 | 1h 43m | Richard Linklater | Lee Daniel | Almost no plot. It drifts between groups the way a night out does. | |
Raising Arizona | 1987 | 1h 34m | Joel and Ethan Coen | Barry Sonnenfeld | The camera runs around like a cartoon character. | |
# Romance | pink
The Apartment | 1960 | 2h 05m | Billy Wilder | Joseph LaShelle | The office set used forced perspective to make the desks go on forever. | |
Pretty Woman | 1990 | 1h 59m | Garry Marshall | Charles Minsky | It began as a much darker script. You can still see the seams. | |
Lost in Translation | 2003 | 1h 41m | Sofia Coppola | Lance Acord | Available light, hotel glass, and long quiet stretches. | SkyShowtime |
Her | 2013 | 2h 06m | Spike Jonze | Hoyte van Hoytema | A future with almost no blue in it. | |
# Drama | buff
A Clockwork Orange | 1971 | 2h 16m | Stanley Kubrick | John Alcott | Wide lenses and slow zooms out. | | Sexual violence early on
There Will Be Blood | 2007 | 2h 38m | Paul Thomas Anderson | Robert Elswit | The opening stretch has almost no dialogue at all. | |
Raging Bull | 1980 | 2h 09m | Martin Scorsese | Michael Chapman | The ring changes size and shape with how the fight feels to him. | |
Thelma & Louise | 1991 | 2h 10m | Ridley Scott | Adrian Biddle | Their look changes with the landscape as they head west. | |
Once Upon a Time in Hollywood | 2019 | 2h 41m | Quentin Tarantino | Robert Richardson | 1969 Los Angeles, rebuilt on real streets. | |
Black Swan | 2010 | 1h 48m | Darren Aronofsky | Matthew Libatique | Handheld and close behind her. Keep an eye on the mirrors. | | Body horror
Eyes Wide Shut | 1999 | 2h 39m | Stanley Kubrick | Larry Smith | Christmas lights in nearly every room. | |
# Sci-fi | sage
2001: A Space Odyssey | 1968 | 2h 29m | Stanley Kubrick | Geoffrey Unsworth | Very slow and very worth a big screen. Phone in another room. | |
Children of Men | 2006 | 1h 49m | Alfonso Cuarón | Emmanuel Lubezki | Long takes that refuse to cut away. Read the backgrounds. | |
Arrival | 2016 | 1h 56m | Denis Villeneuve | Bradford Young | Soft, dim, natural light for an alien movie. | |
Blade Runner 2049 | 2017 | 2h 44m | Denis Villeneuve | Roger Deakins | Each location gets its own color. Deakins finally won his Oscar for it. | |
Minority Report | 2002 | 2h 25m | Steven Spielberg | Janusz Kamiński | The bleached look came partly from how the film was developed. | Disney+ |
# Mystery and suspense | lilac
The Sixth Sense | 1999 | 1h 47m | M. Night Shyamalan | Tak Fujimoto | Red is rationed. Notice what gets it. | | Proper ghost scares
No Country for Old Men | 2007 | 2h 02m | Joel and Ethan Coen | Roger Deakins | Barely any music, so you hear every footstep. | |
Prisoners | 2013 | 2h 33m | Denis Villeneuve | Roger Deakins | Gray rain and weak winter light the whole way through. | | Heavy dread, missing children
# War and history | kraft
Full Metal Jacket | 1987 | 1h 56m | Stanley Kubrick | Douglas Milsome | Two movies in one. The first half is all symmetry. | |
Black Hawk Down | 2001 | 2h 24m | Ridley Scott | Sławomir Idziak | Heavy green and amber filters help you keep track of where you are. | |

## Deep cuts and detours
# Crime | salmon
In Bruges | 2008 | 1h 47m | Martin McDonagh | Eigil Bryld | The medieval city does half the work: pretty, and a bit like purgatory. | |
# Action and adventure | gold
True Grit | 2010 | 1h 50m | Joel and Ethan Coen | Roger Deakins | Listen to the dialogue: formal, barely a contraction in it. | |
# Comedy | mint
The Royal Tenenbaums | 2001 | 1h 50m | Wes Anderson | Robert Yeoman | Everyone wears a uniform, as if they stopped growing up on the same day. | |
Burn After Reading | 2008 | 1h 36m | Joel and Ethan Coen | Emmanuel Lubezki | Shot and scored like a serious spy thriller. Nobody in it is a serious spy. | |
Best in Show | 2000 | 1h 30m | Christopher Guest | Roberto Schaefer | The Spinal Tap method, applied to dog people. | |
Borat | 2006 | 1h 24m | Larry Charles | Anthony Hardwick and Luke Geissbühler | Real people, fake documentary. Watch how long the camera is willing to wait. | |
The Death of Stalin | 2017 | 1h 47m | Armando Iannucci | Zac Nicholson | Everyone keeps their own accent, which somehow makes it scarier and funnier. | |
A Serious Man | 2009 | 1h 46m | Joel and Ethan Coen | Roger Deakins | The Coens at their most personal: suburban Minnesota, 1967. | |
Rushmore | 1998 | 1h 33m | Wes Anderson | Robert Yeoman | The Anderson style arriving, before it got tidy. | |
The Darjeeling Limited | 2007 | 1h 31m | Wes Anderson | Robert Yeoman | Shot on a real moving train. | |
Moonrise Kingdom | 2012 | 1h 34m | Wes Anderson | Robert Yeoman | Shot on Super 16 film, so it looks like a found summer. | |
Fantastic Mr. Fox | 2009 | 1h 27m | Wes Anderson | Tristan Oliver | Stop motion. The fur twitches because animators touched it every frame. | |
Isle of Dogs | 2018 | 1h 42m | Wes Anderson | Tristan Oliver | Look for the Kurosawa influence once you've seen Seven Samurai. | |
# Drama | buff
The Big Short | 2015 | 2h 10m | Adam McKay | Barry Ackroyd | Twitchy documentary camera, and people who talk straight to you. | |
The Virgin Suicides | 1999 | 1h 37m | Sofia Coppola | Edward Lachman | Hazy 70s light. The girls are only seen by boys who don't understand them. | |
Priscilla | 2023 | 1h 53m | Sofia Coppola | Philippe Le Sourd | Graceland as a very soft cage. | |
The Color Purple | 1985 | 2h 34m | Steven Spielberg | Allen Daviau | Spielberg's first big step away from blockbusters. | |
# Sci-fi | sage
District 9 | 2009 | 1h 52m | Neill Blomkamp | Trent Opaloch | Starts as fake news footage and quietly stops being that. | | Gooey body transformation, close to The Thing
Ex Machina | 2014 | 1h 48m | Alex Garland | Rob Hardy | Glass everywhere: who is inside the box keeps changing. Shot partly in Norway. | Viaplay (rent or buy) |
# Mystery and suspense | lilac
The Game | 1997 | 2h 09m | David Fincher | Harris Savides | San Francisco in dark wood and cold money. | |
Nightcrawler | 2014 | 1h 58m | Dan Gilroy | Robert Elswit | Los Angeles after midnight, shot to look strangely beautiful. | Cineast |
Panic Room | 2002 | 1h 47m | David Fincher | Conrad W. Hall and Darius Khondji | The camera floats through walls and a coffee pot handle. | |
The Girl with the Dragon Tattoo | 2011 | 2h 38m | David Fincher | Jeff Cronenweth | Swedish winter you can feel in your teeth. | | Brutal sexual violence
# War and history | kraft
The Last Samurai | 2003 | 2h 34m | Edward Zwick | John Toll | A good one to hold up against Seven Samurai. | |
The English Patient | 1996 | 2h 42m | Anthony Minghella | John Seale | Dunes filmed like skin. Seale also shot Fury Road, in a very different desert. | |
The Favourite | 2018 | 1h 59m | Yorgos Lanthimos | Robbie Ryan | Fisheye lenses make the palace feel like a trap. | |
Jojo Rabbit | 2019 | 1h 48m | Taika Waititi | Mihai Mălaimare Jr. | Storybook color, because you see it the way a kid does. | |
Kingdom of Heaven | 2005 | 2h 25m | Ridley Scott | John Mathieson | Find the director's cut. It is about 45 minutes longer and much better. | Disney+ |
The Aviator | 2004 | 2h 50m | Martin Scorsese | Robert Richardson | The early scenes copy two-color film, which is why the peas look blue. | |
Marie Antoinette | 2006 | 2h 03m | Sofia Coppola | Lance Acord | Post-punk at Versailles. Filmed in the actual palace. | |
# Musicals | coral
Cabaret | 1972 | 2h 04m | Bob Fosse | Geoffrey Unsworth | Nearly every song happens on the club's stage. | |
All That Jazz | 1979 | 2h 03m | Bob Fosse | Giuseppe Rotunno | Fosse making a movie about a man very much like Fosse. | |
Fiddler on the Roof | 1971 | 3h 01m | Norman Jewison | Oswald Morris | Shot through a brown stocking to get that earthy color. | |
Mamma Mia! | 2008 | 1h 48m | Phyllida Lloyd | Haris Zambarloukos | Do not think about the cinematography. Sing. | |
West Side Story | 2021 | 2h 36m | Steven Spielberg | Janusz Kamiński | The camera dances too. | |
Chicago | 2002 | 1h 53m | Rob Marshall | Dion Beebe | The numbers happen in Roxie's head. Straight out of Fosse. | |
Moulin Rouge! | 2001 | 2h 08m | Baz Luhrmann | Donald McAlpine | Frantic cutting for the first act, then it lets you breathe. | Disney+ |

## Worth a rewatch
# Crime | salmon
The Wolf of Wall Street | 2013 | 3h | Martin Scorsese | Rodrigo Prieto | Goodfellas with stockbrokers. Good to compare. | |
Fargo | 1996 | 1h 38m | Joel and Ethan Coen | Roger Deakins | Snow so flat there is no horizon. | |
The Departed | 2006 | 2h 31m | Martin Scorsese | Michael Ballhaus | Look for X shapes hidden in the frame. | |
# Action and adventure | gold
The Bourne Identity | 2002 | 1h 59m | Doug Liman | Oliver Wood | The start of the grounded, scrappy spy movie. | |
Gladiator | 2000 | 2h 35m | Ridley Scott | John Mathieson | Choppy shutter in the opening battle, golden haze for home. | |
Mad Max: Fury Road | 2015 | 2h | George Miller | John Seale | The action stays in the center of the frame, so fast cuts never lose you. | |
# Comedy | mint
The Grand Budapest Hotel | 2014 | 1h 39m | Wes Anderson | Robert Yeoman | The screen changes shape with each time period. | |
# Romance | pink
500 Days of Summer | 2009 | 1h 35m | Marc Webb | Eric Steelberg | Ask how reliable he is as a narrator. It plays differently as an adult. | |
# Sci-fi | sage
Edge of Tomorrow | 2014 | 1h 53m | Doug Liman | Dion Beebe | Watch how the editing skips what you already know. | |
The Matrix | 1999 | 2h 16m | Lana and Lilly Wachowski | Bill Pope | Green tint inside the Matrix, blue outside it. | |
`;

// Rank on the IMDb Top 250 as it stood on 1 January 2026. Used to order each tier.
const TOP250 = {
 "The Shawshank Redemption": 1,
 "The Godfather": 2,
 "Pulp Fiction": 9,
 "The Good, the Bad and the Ugly": 10,
 "Fight Club": 13,
 "The Matrix": 16,
 "Goodfellas": 17,
 "Se7en": 20,
 "The Silence of the Lambs": 22,
 "Seven Samurai": 23,
 "The Green Mile": 25,
 "Terminator 2: Judgment Day": 28,
 "Gladiator": 33,
 "Parasite": 34,
 "The Departed": 39,
 "The Prestige": 41,
 "The Usual Suspects": 48,
 "Apocalypse Now": 55,
 "Memento": 57,
 "Dr. Strangelove": 81,
 "Braveheart": 82,
 "American Beauty": 84,
 "Singin' in the Rain": 88,
 "The Apartment": 98,
 "2001: A Space Odyssey": 100,
 "Reservoir Dogs": 101,
 "Scarface": 102,
 "Full Metal Jacket": 108,
 "A Clockwork Orange": 118,
 "The Wolf of Wall Street": 127,
 "Taxi Driver": 134,
 "There Will Be Blood": 138,
 "The Sixth Sense": 142,
 "Casino": 144,
 "No Country for Old Men": 145,
 "Top Gun: Maverick": 147,
 "Prisoners": 148,
 "Kill Bill: Vol. 1": 151,
 "Catch Me If You Can": 172,
 "Fargo": 178,
 "Raging Bull": 179,
 "Mad Max: Fury Road": 185,
 "The Grand Budapest Hotel": 190,
 "Blade Runner": 193,
 "Rocky": 212,
 "The Terminator": 222,
 "The Big Lebowski": 223
};

// Movies already checked off when the site was made.
const ALREADY_SEEN = ["Rocky", "Blade Runner", "The Prestige"];

// Pairs for the "Double features" shelf on the Your reel tab: first movie, second movie, why.
const DOUBLE_FEATURES = [
  ["Top Gun", "Top Gun: Maverick", "Thirty-six years apart. The sequel is built on your memory of the first."],
  ["The Terminator", "Terminator 2: Judgment Day", "Same director, same threat, a much bigger budget."],
  ["Blade Runner", "Blade Runner 2049", "Two great cinematographers, one rainy future."],
  ["The Good, the Bad and the Ugly", "Kill Bill: Vol. 2", "Tarantino borrowing from Leone."],
  ["Seven Samurai", "Isle of Dogs", "Wes Anderson named Kurosawa as an influence."],
  ["Reservoir Dogs", "Pulp Fiction", "Tarantino finding his voice, then turning it all the way up."],
  ["The Matrix", "Kill Bill: Vol. 1", "Yuen Woo-ping choreographed the fights in both."],
  ["This Is Spinal Tap", "Best in Show", "Christopher Guest, from actor in one to director of the other."],
  ["Goodfellas", "The Wolf of Wall Street", "Scorsese letting a charming criminal narrate."],
  ["The Shawshank Redemption", "The Green Mile", "Stephen King prison stories, both adapted by Frank Darabont."],
  ["Lost in Translation", "Her", "Sofia Coppola and Spike Jonze, once married, each on loneliness."],
  ["Cabaret", "Chicago", "Bob Fosse directed one and staged the other on Broadway first."],
  ["The English Patient", "Mad Max: Fury Road", "John Seale shot two very different deserts."],
];
