// Sample data for schema.sql. Prices and stock are invented examples, not the shops' real prices.

// [name, branch, city, owner email, status, price factor, ingredients the shop does not sell]
const stores = [
  ['Carrefour', 'City Mall', 'Amman', 'carrefour@mealplan.local', 'active', 1.0, []],
  ['Cozmo', 'Sweifieh', 'Amman', 'cozmo@mealplan.local', 'active', 1.08, ['jameed', 'shrak']],
  ['Safeway', 'Shmeisani', 'Amman', 'safeway@mealplan.local', 'active', 1.05, ['freekeh']],
  ['Sameh Mall', 'Zarqa', 'Zarqa', 'samehmall@mealplan.local', 'active', 0.93, ['halloumi', 'mushrooms']],
  ['Al-Salam Market', 'Irbid', 'Irbid', 'alsalam@mealplan.local', 'pending', 0.97, []]
];

// key: [name, category, unit, allergens, animal, pack size, pack label, base price, substitute key, product name]
const ingredients = {
  chicken_breast: ['Chicken breast', 'Meat & poultry', 'g', [], 'meat', 1000, '1 kg', 4.6, 'chicken_thigh', 'Fresh chicken breast fillet'],
  chicken_thigh: ['Chicken thighs', 'Meat & poultry', 'g', [], 'meat', 1000, '1 kg', 3.2, null, 'Fresh chicken thighs'],
  beef_mince: ['Minced beef', 'Meat & poultry', 'g', [], 'meat', 500, '500 g', 4.25, 'chicken_mince', 'Local minced beef'],
  chicken_mince: ['Minced chicken', 'Meat & poultry', 'g', [], 'meat', 500, '500 g', 2.6, null, 'Minced chicken'],
  lamb: ['Lamb shoulder', 'Meat & poultry', 'g', [], 'meat', 1000, '1 kg', 10.5, 'chicken_thigh', 'Local lamb shoulder'],
  tuna: ['Canned tuna', 'Pantry', 'g', ['fish'], 'fish', 160, '160 g', 0.95, null, 'Light tuna in oil'],
  eggs: ['Eggs', 'Dairy & eggs', 'pc', ['egg'], 'egg', 30, '30 pcs', 3.1, null, 'Fresh eggs tray'],
  milk: ['Fresh milk', 'Dairy & eggs', 'ml', ['dairy'], 'dairy', 1000, '1 L', 0.95, null, 'Full cream fresh milk'],
  laban: ['Yogurt (laban)', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 1000, '1 kg', 1.1, null, 'Plain yogurt laban'],
  labneh: ['Labneh', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 500, '500 g', 1.65, null, 'Labneh'],
  white_cheese: ['Akkawi cheese', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 500, '500 g', 2.6, null, 'Akkawi white cheese'],
  halloumi: ['Halloumi cheese', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 250, '250 g', 2.1, 'white_cheese', 'Halloumi cheese'],
  butter: ['Butter', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 200, '200 g', 1.55, null, 'Unsalted butter'],
  jameed: ['Jameed', 'Dairy & eggs', 'g', ['dairy'], 'dairy', 250, '250 g', 3.25, null, 'Karaki jameed (dried yogurt)'],
  rice_basmati: ['Basmati rice', 'Grains & bread', 'g', [], 'none', 1000, '1 kg', 1.75, 'rice_egyptian', 'Basmati rice'],
  rice_egyptian: ['Egyptian rice', 'Grains & bread', 'g', [], 'none', 1000, '1 kg', 1.05, null, 'Egyptian short-grain rice'],
  bulgur: ['Bulgur', 'Grains & bread', 'g', ['gluten'], 'none', 1000, '1 kg', 0.85, null, 'Fine bulgur'],
  freekeh: ['Freekeh', 'Grains & bread', 'g', ['gluten'], 'none', 1000, '1 kg', 2.4, 'bulgur', 'Green freekeh'],
  lentils_red: ['Red lentils', 'Pantry', 'g', [], 'none', 1000, '1 kg', 1.2, null, 'Split red lentils'],
  lentils_brown: ['Brown lentils', 'Pantry', 'g', [], 'none', 1000, '1 kg', 1.25, null, 'Whole brown lentils'],
  chickpeas_can: ['Canned chickpeas', 'Pantry', 'g', [], 'none', 400, '400 g', 0.45, null, 'Boiled chickpeas can'],
  fava_can: ['Canned fava beans', 'Pantry', 'g', [], 'none', 400, '400 g', 0.45, null, 'Foul medames can'],
  pasta: ['Spaghetti', 'Grains & bread', 'g', ['gluten'], 'none', 500, '500 g', 0.55, null, 'Spaghetti No. 5'],
  vermicelli: ['Vermicelli', 'Grains & bread', 'g', ['gluten'], 'none', 500, '500 g', 0.5, null, 'Vermicelli (shairieh)'],
  flour: ['Flour', 'Grains & bread', 'g', ['gluten'], 'none', 1000, '1 kg', 0.55, null, 'All-purpose flour'],
  oats: ['Rolled oats', 'Grains & bread', 'g', ['gluten'], 'none', 500, '500 g', 1.25, null, 'Rolled oats'],
  arabic_bread: ['Arabic bread', 'Grains & bread', 'g', ['gluten'], 'none', 1000, '1 kg bag', 0.4, null, 'Arabic bread (khubz)'],
  taboon: ['Taboon bread', 'Grains & bread', 'g', ['gluten'], 'none', 600, '600 g', 0.75, 'arabic_bread', 'Taboon bread'],
  shrak: ['Shrak bread', 'Grains & bread', 'g', ['gluten'], 'none', 500, '500 g', 0.6, 'arabic_bread', 'Shrak bread'],
  falafel_mix: ['Falafel mix', 'Pantry', 'g', [], 'none', 400, '400 g', 1.1, null, 'Falafel mix'],
  tahini: ['Tahini', 'Pantry', 'g', ['sesame'], 'none', 400, '400 g', 1.6, null, 'Tahini'],
  olive_oil: ['Olive oil', 'Pantry', 'ml', [], 'none', 1000, '1 L', 5.5, 'sunflower_oil', 'Jordanian extra virgin olive oil'],
  sunflower_oil: ['Sunflower oil', 'Pantry', 'ml', [], 'none', 1800, '1.8 L', 2.4, null, 'Sunflower oil'],
  tomato: ['Tomatoes', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.6, null, 'Tomatoes'],
  cucumber: ['Cucumbers', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.55, null, 'Cucumbers'],
  onion: ['Onions', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.45, null, 'Red onions'],
  potato: ['Potatoes', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.5, null, 'Potatoes'],
  garlic: ['Garlic', 'Vegetables & fruit', 'g', [], 'none', 250, '250 g', 0.55, null, 'Garlic'],
  eggplant: ['Eggplant', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.6, null, 'Eggplant'],
  cauliflower: ['Cauliflower', 'Vegetables & fruit', 'g', [], 'none', 1200, '1 head', 0.8, null, 'Cauliflower'],
  zucchini: ['Zucchini', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.75, null, 'Zucchini (kousa)'],
  bell_pepper: ['Bell peppers', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 1.2, null, 'Bell peppers'],
  carrot: ['Carrots', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.5, null, 'Carrots'],
  green_beans: ['Green beans', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 1.1, null, 'Green beans'],
  okra: ['Frozen okra', 'Frozen', 'g', [], 'none', 400, '400 g', 0.95, null, 'Frozen baby okra'],
  molokhia: ['Frozen molokhia', 'Frozen', 'g', [], 'none', 400, '400 g', 1.0, null, 'Frozen chopped molokhia'],
  spinach: ['Spinach', 'Vegetables & fruit', 'g', [], 'none', 500, '500 g', 0.7, null, 'Fresh spinach'],
  cabbage: ['Cabbage', 'Vegetables & fruit', 'g', [], 'none', 1500, '1 head', 0.6, null, 'White cabbage'],
  mushrooms: ['Mushrooms', 'Vegetables & fruit', 'g', [], 'none', 250, '250 g', 1.05, null, 'White mushrooms'],
  lettuce: ['Lettuce', 'Vegetables & fruit', 'pc', [], 'none', 1, '1 head', 0.4, null, 'Romaine lettuce'],
  lemon: ['Lemons', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.9, null, 'Lemons'],
  parsley: ['Parsley', 'Vegetables & fruit', 'pc', [], 'none', 1, '1 bunch', 0.15, null, 'Parsley bunch'],
  mint: ['Mint', 'Vegetables & fruit', 'pc', [], 'none', 1, '1 bunch', 0.15, null, 'Mint bunch'],
  banana: ['Bananas', 'Vegetables & fruit', 'g', [], 'none', 1000, '1 kg', 0.95, null, 'Bananas'],
  tomato_paste: ['Tomato paste', 'Pantry', 'g', [], 'none', 400, '400 g', 0.7, null, 'Tomato paste'],
  zaatar: ["Za'atar", 'Spices', 'g', ['sesame'], 'none', 250, '250 g', 1.5, null, "Jordanian za'atar"],
  sumac: ['Sumac', 'Spices', 'g', [], 'none', 100, '100 g', 0.65, null, 'Sumac'],
  baharat: ['Seven spices', 'Spices', 'g', [], 'none', 100, '100 g', 0.6, null, 'Seven spices (baharat)'],
  stock_cubes: ['Chicken stock cubes', 'Pantry', 'pc', ['gluten'], 'meat', 8, '8 cubes', 0.75, null, 'Chicken stock cubes'],
  almonds: ['Almonds', 'Pantry', 'g', ['nuts'], 'none', 200, '200 g', 2.2, null, 'Blanched almonds'],
  pine_nuts: ['Pine nuts', 'Pantry', 'g', ['nuts'], 'none', 100, '100 g', 3.5, 'almonds', 'Pine nuts'],
  honey: ['Honey', 'Pantry', 'g', [], 'none', 500, '500 g', 3.0, null, 'Natural honey'],
  basil: ['Basil', 'Vegetables & fruit', 'pc', [], 'none', 1, '1 bunch', 0.35, null, 'Basil bunch'],
  soy_sauce: ['Soy sauce', 'Pantry', 'ml', ['soy', 'gluten'], 'none', 250, '250 ml', 1.2, null, 'Soy sauce'],
};


// Ingredients and steps for the 15 version 1 recipes: [meal type, cuisine, minutes, [[ingredient key, quantity for 4]], steps]
const version1Recipes = {
  'Mansaf': ['main', 'Jordanian', 120, [['lamb', 1500], ['jameed', 250], ['rice_egyptian', 600], ['shrak', 300], ['almonds', 60], ['butter', 50], ['baharat', 10]], ['Soak and blend the jameed.', 'Boil the lamb, then simmer it in the jameed sauce.', 'Cook the rice with butter.', 'Layer shrak, rice and lamb; garnish with almonds.']],
  'Maqluba': ['main', 'Jordanian', 75, [['chicken_thigh', 1000], ['rice_basmati', 500], ['eggplant', 700], ['cauliflower', 600], ['tomato', 300], ['onion', 150], ['baharat', 15], ['sunflower_oil', 250], ['laban', 500], ['almonds', 50]], ['Season the chicken and brown it in a deep pot.', 'Fry the eggplant and cauliflower until golden.', 'Rinse the rice and soak it for 15 minutes.', 'Layer tomatoes, chicken, vegetables and rice in the pot.', 'Add hot stock, cover and cook on low heat for 30 minutes.', 'Rest 10 minutes, flip onto a tray and serve with yogurt.']],
  'Mujadara': ['main', 'Levantine', 45, [['lentils_brown', 400], ['rice_egyptian', 250], ['onion', 500], ['olive_oil', 80], ['cucumber', 300], ['tomato', 300], ['laban', 500]], ['Boil the lentils until half cooked.', 'Add rice and cook together.', 'Fry sliced onions until crisp.', 'Serve topped with onions, with salad and yogurt.']],
  'Falafel Plate': ['main', 'Levantine', 30, [['falafel_mix', 400], ['sunflower_oil', 300], ['arabic_bread', 400], ['tomato', 200], ['cucumber', 200], ['tahini', 80], ['lemon', 50]], ['Mix the falafel powder with water and rest it for 15 minutes.', 'Shape and fry until golden.', 'Thin the tahini with lemon juice and water.', 'Serve with pita, vegetables and sauce.']],
  'Hummus and Pita': ['breakfast', 'Levantine', 15, [['chickpeas_can', 800], ['tahini', 120], ['lemon', 100], ['garlic', 10], ['olive_oil', 30], ['arabic_bread', 400], ['parsley', 1]], ['Blend chickpeas with tahini, lemon and garlic.', 'Loosen with a little cold water.', 'Finish with olive oil and parsley.', 'Serve with bread.']],
  'Chicken Shawarma Wrap': ['main', 'Levantine', 30, [['chicken_breast', 700], ['arabic_bread', 500], ['laban', 200], ['garlic', 20], ['cucumber', 200], ['lemon', 100], ['baharat', 15], ['sunflower_oil', 40]], ['Marinate sliced chicken with spices and lemon.', 'Sear the chicken until charred.', 'Mix the yogurt with garlic.', 'Wrap the chicken in bread with sauce and cucumber.']],
  'Lentil Soup': ['main', 'Jordanian', 35, [['lentils_red', 400], ['onion', 150], ['carrot', 200], ['potato', 200], ['baharat', 10], ['olive_oil', 30], ['lemon', 100], ['arabic_bread', 300]], ['Soften onion and carrot in oil.', 'Add lentils, potato and water; simmer 25 minutes.', 'Blend smooth and season.', 'Serve with lemon and toasted bread.']],
  'Fattoush Salad': ['main', 'Levantine', 20, [['lettuce', 1], ['tomato', 400], ['cucumber', 400], ['bell_pepper', 150], ['mint', 1], ['parsley', 1], ['sumac', 15], ['olive_oil', 60], ['arabic_bread', 300], ['lemon', 100]], ['Toast bread pieces until crisp.', 'Chop the vegetables and herbs.', 'Dress with lemon, oil and sumac.', 'Add the bread just before serving.']],
  'Shish Tawook': ['main', 'Levantine', 45, [['chicken_breast', 900], ['laban', 200], ['garlic', 20], ['lemon', 100], ['tomato_paste', 30], ['rice_egyptian', 400], ['sunflower_oil', 40]], ['Marinate the chicken in yogurt, garlic, lemon and tomato paste.', 'Thread it onto skewers and grill for 12 minutes.', 'Cook the rice.', 'Serve the skewers over rice.']],
  'Kofta Bil Tahini': ['main', 'Jordanian', 60, [['beef_mince', 800], ['potato', 800], ['tahini', 200], ['onion', 150], ['parsley', 1], ['lemon', 150], ['baharat', 10]], ['Mix the mince with onion, parsley and spices.', 'Press into a tray and top with sliced potato.', 'Bake for 25 minutes.', 'Pour over tahini mixed with lemon and water, then bake for 15 minutes.']],
  'Musakhan': ['main', 'Palestinian', 70, [['chicken_thigh', 1200], ['onion', 1000], ['sumac', 40], ['olive_oil', 200], ['taboon', 600], ['almonds', 50]], ['Roast the seasoned chicken.', 'Cook onions slowly in olive oil with sumac.', 'Spread onions on bread and top with chicken.', 'Bake 10 minutes and garnish with almonds.']],
  'Shakshuka': ['breakfast', 'Levantine', 25, [['eggs', 8], ['tomato', 800], ['onion', 200], ['bell_pepper', 200], ['garlic', 10], ['olive_oil', 30], ['arabic_bread', 300]], ['Soften onion, pepper and garlic in oil.', 'Add chopped tomatoes and simmer 10 minutes.', 'Crack in the eggs, cover and cook until set.', 'Serve with bread.']],
  'Pasta Marinara': ['main', 'Italian', 25, [['pasta', 500], ['tomato', 800], ['tomato_paste', 50], ['garlic', 15], ['onion', 100], ['olive_oil', 40], ['basil', 1]], ['Cook the pasta.', 'Soften onion and garlic in olive oil.', 'Add the tomatoes and paste, then simmer for 15 minutes.', 'Stir in the basil and toss with the pasta.']],
  'Grilled Chicken and Rice': ['main', 'International', 40, [['chicken_breast', 800], ['rice_basmati', 400], ['carrot', 200], ['zucchini', 300], ['lemon', 50], ['olive_oil', 30]], ['Season the chicken with lemon and oil.', 'Grill it for 6 minutes on each side.', 'Cook the rice.', 'Steam the vegetables and serve together.']],
  'Vegetable Stir Fry': ['main', 'International', 20, [['bell_pepper', 300], ['carrot', 300], ['zucchini', 300], ['mushrooms', 250], ['garlic', 15], ['soy_sauce', 60], ['sunflower_oil', 40]], ['Slice all the vegetables thinly.', 'Heat the oil and fry the garlic.', 'Add the vegetables and stir over high heat for 6 minutes.', 'Finish with soy sauce.']]
};

// Recipes added in version 2: [title, meal type, cuisine, minutes, description, [[ingredient key, quantity for 4]], steps]
const newRecipes = [
  ['Foul medames', 'breakfast', 'Jordanian', 15, 'Warm fava beans with lemon, garlic and olive oil.', [['fava_can', 800], ['olive_oil', 30], ['lemon', 100], ['garlic', 10], ['tomato', 200], ['arabic_bread', 400]], ['Warm the beans with a splash of water.', 'Mash lightly with garlic and lemon juice.', 'Top with olive oil and chopped tomato.', 'Serve with warm bread.']],
  ["Labneh & za'atar plate", 'breakfast', 'Jordanian', 10, "Labneh with za'atar, olive oil and fresh vegetables.", [['labneh', 300], ['zaatar', 40], ['olive_oil', 60], ['cucumber', 300], ['tomato', 300], ['arabic_bread', 400]], ['Spread labneh on a plate.', "Sprinkle za'atar and drizzle oil.", 'Slice the vegetables.', 'Serve with bread.']],
  ['Oats with banana & honey', 'breakfast', 'International', 10, 'Warm oats cooked in milk with banana.', [['oats', 320], ['milk', 800], ['banana', 400], ['honey', 60]], ['Simmer oats in milk for 5 minutes.', 'Slice the bananas.', 'Top with banana and honey.']],
  ['Cheese & vegetable omelette', 'breakfast', 'International', 15, 'Fluffy omelette with Akkawi cheese and peppers.', [['eggs', 8], ['white_cheese', 150], ['tomato', 200], ['bell_pepper', 150], ['butter', 30], ['arabic_bread', 300]], ['Beat the eggs.', 'Cook peppers in butter, add eggs and cheese.', 'Fold and serve with tomato and bread.']],
  ["Manakish za'atar", 'breakfast', 'Levantine', 40, "Home-made flatbreads topped with za'atar and olive oil.", [['flour', 500], ['zaatar', 80], ['olive_oil', 120], ['tomato', 200], ['cucumber', 200]], ['Make a soft dough and rest 20 minutes.', 'Roll into rounds.', "Spread za'atar mixed with oil.", 'Bake in a hot oven 8 minutes.']],
  ['Grilled halloumi plate', 'breakfast', 'Levantine', 15, 'Pan-grilled halloumi with fresh vegetables.', [['halloumi', 250], ['tomato', 300], ['cucumber', 300], ['arabic_bread', 300], ['olive_oil', 20]], ['Slice and pan-grill the halloumi.', 'Cut the vegetables.', 'Serve warm with bread.']],
  ['Chicken shawarma bowls', 'main', 'Levantine', 30, 'Spiced chicken over rice with garlic yogurt.', [['chicken_breast', 800], ['rice_basmati', 400], ['laban', 300], ['garlic', 20], ['tomato', 200], ['cucumber', 200], ['lemon', 100], ['baharat', 15], ['sunflower_oil', 40]], ['Marinate sliced chicken with spices and lemon.', 'Cook the rice.', 'Sear the chicken until charred.', 'Serve over rice with garlic yogurt and salad.']],
  ['Kofta bil saniyeh', 'main', 'Jordanian', 60, 'Baked kofta with potatoes in tomato sauce.', [['beef_mince', 800], ['potato', 800], ['tomato', 600], ['onion', 150], ['parsley', 1], ['tomato_paste', 70], ['baharat', 10], ['arabic_bread', 300]], ['Mix mince with onion, parsley and spices.', 'Press into a tray and top with sliced potato and tomato.', 'Pour over diluted tomato paste.', 'Bake 40 minutes.']],
  ['Kousa mahshi', 'main', 'Levantine', 90, 'Zucchini stuffed with rice and minced meat.', [['zucchini', 1500], ['rice_egyptian', 300], ['beef_mince', 400], ['tomato', 500], ['tomato_paste', 70], ['garlic', 15], ['mint', 1], ['baharat', 10]], ['Core the zucchini.', 'Mix rice, mince and spices and stuff loosely.', 'Simmer in tomato sauce with garlic and mint for 50 minutes.']],
  ['Freekeh soup with chicken', 'main', 'Jordanian', 50, 'Smoky green wheat soup with shredded chicken.', [['freekeh', 300], ['chicken_breast', 500], ['onion', 150], ['stock_cubes', 2], ['baharat', 10], ['butter', 20]], ['Boil the chicken with stock cubes.', 'Toast freekeh in butter with onion.', 'Add broth and simmer 30 minutes.', 'Add shredded chicken.']],
  ['Chicken kabsa', 'main', 'Gulf', 70, 'Spiced rice with chicken, tomato and carrots.', [['chicken_thigh', 1000], ['rice_basmati', 600], ['tomato', 300], ['onion', 200], ['carrot', 150], ['tomato_paste', 50], ['baharat', 20], ['sunflower_oil', 40], ['almonds', 40]], ['Brown the chicken with onion and spices.', 'Add tomato, paste and water; simmer.', 'Add rice and carrots and cook covered.', 'Garnish with almonds.']],
  ['Tuna tomato pasta', 'main', 'Italian', 25, 'Quick spaghetti with tuna and tomato sauce.', [['pasta', 500], ['tuna', 480], ['tomato', 600], ['garlic', 15], ['olive_oil', 40], ['onion', 100]], ['Cook the spaghetti.', 'Make a quick tomato and garlic sauce.', 'Stir in the tuna.', 'Toss with pasta.']],
  ['Fasolia with rice', 'main', 'Levantine', 60, 'Green bean and tomato stew with vermicelli rice.', [['green_beans', 800], ['beef_mince', 300], ['tomato', 500], ['tomato_paste', 70], ['onion', 150], ['garlic', 15], ['rice_egyptian', 400], ['vermicelli', 50], ['sunflower_oil', 30]], ['Brown mince with onion and garlic.', 'Add beans, tomato and paste; simmer 35 minutes.', 'Toast vermicelli in oil, add rice and water.', 'Serve stew over rice.']],
  ['Bamia with rice', 'main', 'Levantine', 70, 'Okra and lamb in garlicky tomato sauce.', [['okra', 800], ['lamb', 400], ['tomato', 500], ['tomato_paste', 70], ['garlic', 20], ['rice_egyptian', 400], ['vermicelli', 50]], ['Brown the lamb pieces.', 'Add okra, tomato, paste and garlic.', 'Simmer 40 minutes.', 'Serve with vermicelli rice.']],
  ['Molokhia with chicken', 'main', 'Levantine', 60, 'Molokhia stew with chicken, garlic and lemon.', [['molokhia', 800], ['chicken_thigh', 800], ['garlic', 30], ['lemon', 100], ['stock_cubes', 2], ['rice_egyptian', 400], ['vermicelli', 50], ['sunflower_oil', 30]], ['Boil chicken with stock cubes.', 'Add molokhia to the broth and simmer.', 'Fry garlic and stir it in.', 'Serve with rice and lemon.']],
  ['Fattoush with grilled chicken', 'main', 'Levantine', 30, 'Crunchy bread salad with sumac and grilled chicken.', [['chicken_breast', 600], ['lettuce', 1], ['tomato', 400], ['cucumber', 400], ['bell_pepper', 150], ['mint', 1], ['parsley', 1], ['sumac', 15], ['olive_oil', 60], ['arabic_bread', 200], ['lemon', 100]], ['Grill the seasoned chicken.', 'Toast bread pieces until crisp.', 'Chop the vegetables and herbs.', 'Dress with lemon, oil and sumac.']],
  ['Tabbouleh & falafel plate', 'main', 'Levantine', 40, 'Parsley tabbouleh with falafel and tahini.', [['falafel_mix', 400], ['sunflower_oil', 300], ['bulgur', 120], ['parsley', 3], ['mint', 1], ['tomato', 400], ['lemon', 150], ['olive_oil', 60], ['tahini', 80], ['arabic_bread', 300]], ['Soak the bulgur.', 'Chop parsley, mint and tomato finely.', 'Dress with lemon and oil.', 'Fry falafel and serve with tahini.']],
  ['Mnazaleh with rice', 'main', 'Levantine', 50, 'Eggplant and chickpea stew.', [['eggplant', 800], ['chickpeas_can', 400], ['tomato', 600], ['onion', 150], ['garlic', 15], ['olive_oil', 60], ['rice_egyptian', 400]], ['Roast cubed eggplant.', 'Cook onion and garlic, add tomato and chickpeas.', 'Add eggplant and simmer 20 minutes.', 'Serve with rice.']],
  ['Spinach fatayer', 'main', 'Levantine', 60, 'Baked triangles filled with lemony spinach.', [['flour', 500], ['spinach', 600], ['onion', 200], ['sumac', 15], ['lemon', 100], ['olive_oil', 100], ['laban', 400]], ['Make dough and rest.', 'Mix spinach, onion, sumac and lemon.', 'Fill and fold into triangles.', 'Bake 20 minutes and serve with yogurt.']],
  ['Batata w bayd', 'main', 'Jordanian', 25, 'Potatoes and eggs pan-fried with onion.', [['potato', 800], ['eggs', 8], ['onion', 150], ['sunflower_oil', 60], ['arabic_bread', 300], ['tomato', 300], ['cucumber', 300]], ['Fry diced potato and onion.', 'Pour in beaten eggs and stir until set.', 'Serve with salad and bread.']],
  ['Chickpea & potato stew', 'main', 'Levantine', 45, 'Hearty vegan stew over rice.', [['chickpeas_can', 800], ['potato', 600], ['tomato', 500], ['onion', 150], ['garlic', 15], ['baharat', 10], ['olive_oil', 40], ['rice_egyptian', 400]], ['Soften onion and garlic.', 'Add potato, tomato and chickpeas.', 'Simmer 25 minutes.', 'Serve with rice.']],
  ['Chicken & mushroom pasta', 'main', 'Italian', 30, 'Creamy spaghetti with chicken and mushrooms.', [['pasta', 500], ['chicken_breast', 500], ['mushrooms', 500], ['milk', 400], ['butter', 40], ['garlic', 15]], ['Cook the pasta.', 'Sear chicken, then mushrooms and garlic in butter.', 'Add milk and reduce to a sauce.', 'Toss with pasta.']],
  ['Malfouf (cabbage rolls)', 'main', 'Levantine', 90, 'Cabbage leaves rolled with rice and meat, cooked with garlic and lemon.', [['cabbage', 1500], ['rice_egyptian', 400], ['beef_mince', 400], ['garlic', 30], ['lemon', 150], ['tomato', 300], ['baharat', 10]], ['Blanch the cabbage leaves.', 'Mix rice, mince and spices.', 'Roll and pack in a pot with tomato.', 'Simmer with garlic and lemon 45 minutes.']],
  ['Sheikh al-mahshi', 'main', 'Levantine', 75, 'Fried eggplant stuffed with mince and pine nuts.', [['eggplant', 1200], ['beef_mince', 500], ['onion', 150], ['tomato', 500], ['tomato_paste', 70], ['pine_nuts', 30], ['sunflower_oil', 200], ['rice_egyptian', 400]], ['Fry whole eggplants until soft.', 'Cook mince with onion and pine nuts.', 'Stuff the eggplants and bake in tomato sauce.', 'Serve with rice.']],
  ['Vegetable rice with laban', 'main', 'Jordanian', 40, 'Buttery rice with vegetables, served with yogurt.', [['rice_basmati', 500], ['carrot', 300], ['bell_pepper', 200], ['zucchini', 300], ['onion', 150], ['butter', 40], ['laban', 500], ['baharat', 10]], ['Soften vegetables in butter.', 'Add rice, spices and water.', 'Cook covered 20 minutes.', 'Serve with yogurt.']],
];

// Food the demo shopper already has at home
const kitchen = [['rice_egyptian', 1500], ['lentils_red', 400], ['sunflower_oil', 900], ['onion', 500], ['garlic', 100]];

// Approximate kcal, protein and carbohydrates: per 100 g or 100 ml, or per piece for ingredients counted in pieces.
const nutrition = {
  chicken_breast: [120, 22.5, 0], chicken_thigh: [180, 17, 0], beef_mince: [230, 18, 0], chicken_mince: [145, 18, 0], lamb: [230, 17, 0],
  tuna: [190, 26, 0], eggs: [72, 6.3, 0.4], milk: [62, 3.2, 4.8], laban: [61, 3.5, 4.7], labneh: [155, 8, 5], white_cheese: [270, 18, 2],
  halloumi: [320, 22, 2], butter: [717, 0.9, 0.1], jameed: [320, 45, 15], rice_basmati: [355, 8, 78], rice_egyptian: [358, 6.5, 79],
  bulgur: [342, 12, 76], freekeh: [350, 13, 70], lentils_red: [358, 24, 63], lentils_brown: [352, 25, 63], chickpeas_can: [120, 6, 16],
  fava_can: [90, 6, 13], pasta: [358, 13, 72], vermicelli: [358, 12, 73], flour: [364, 10, 76], oats: [380, 13, 67], arabic_bread: [275, 9, 56],
  taboon: [265, 9, 54], shrak: [280, 9, 58], falafel_mix: [340, 18, 50], tahini: [595, 17, 21], olive_oil: [810, 0, 0], sunflower_oil: [810, 0, 0],
  tomato: [18, 0.9, 3.9], cucumber: [15, 0.7, 3.6], onion: [40, 1.1, 9.3], potato: [77, 2, 17], garlic: [149, 6.4, 33], eggplant: [25, 1, 5.9],
  cauliflower: [25, 1.9, 5], zucchini: [17, 1.2, 3.1], bell_pepper: [28, 1, 6], carrot: [41, 0.9, 9.6], green_beans: [31, 1.8, 7], okra: [33, 1.9, 7.5],
  molokhia: [34, 4.6, 5.8], spinach: [23, 2.9, 3.6], cabbage: [25, 1.3, 5.8], mushrooms: [22, 3.1, 3.3], lettuce: [50, 4, 9], lemon: [29, 1.1, 9],
  parsley: [20, 1.6, 3.5], mint: [15, 1, 2.6], banana: [89, 1.1, 23], tomato_paste: [82, 4.3, 19], zaatar: [320, 12, 35], sumac: [240, 5, 60],
  baharat: [300, 11, 55], stock_cubes: [20, 1, 2], almonds: [580, 21, 22], pine_nuts: [673, 14, 13], honey: [304, 0.3, 82], basil: [7, 0.9, 0.8],
  soy_sauce: [53, 8, 5]
};

// The kind of protein an ingredient counts as, for the "favourite protein" question
const proteins = {
  chicken: ['chicken_breast', 'chicken_thigh', 'chicken_mince'], beef: ['beef_mince'], lamb: ['lamb'], fish: ['tuna'], eggs: ['eggs']
};

// Kitchen equipment each recipe can be cooked with: any one is enough. Recipes in no list need no cooking.
const equipment = {
  stove: ['Mansaf', 'Maqluba', 'Mujadara', 'Falafel Plate', 'Chicken Shawarma Wrap', 'Lentil Soup', 'Shish Tawook', 'Shakshuka', 'Pasta Marinara',
    'Grilled Chicken and Rice', 'Vegetable Stir Fry', 'Foul medames', 'Oats with banana & honey', 'Cheese & vegetable omelette', 'Grilled halloumi plate',
    'Chicken shawarma bowls', 'Kousa mahshi', 'Freekeh soup with chicken', 'Chicken kabsa', 'Tuna tomato pasta', 'Fasolia with rice', 'Bamia with rice',
    'Molokhia with chicken', 'Fattoush with grilled chicken', 'Tabbouleh & falafel plate', 'Mnazaleh with rice', 'Batata w bayd', 'Chickpea & potato stew',
    'Chicken & mushroom pasta', 'Malfouf (cabbage rolls)', 'Vegetable rice with laban'],
  oven: ['Falafel Plate', 'Shish Tawook', 'Kofta Bil Tahini', 'Musakhan', "Manakish za'atar", 'Kofta bil saniyeh', 'Fattoush with grilled chicken',
    'Tabbouleh & falafel plate', 'Spinach fatayer', 'Sheikh al-mahshi'],
  microwave: ['Foul medames', 'Oats with banana & honey'],
  air_fryer: ['Falafel Plate', 'Chicken Shawarma Wrap', 'Grilled halloumi plate', 'Fattoush with grilled chicken', 'Tabbouleh & falafel plate']
};

module.exports = { stores, ingredients, version1Recipes, newRecipes, kitchen, nutrition, proteins, equipment };
