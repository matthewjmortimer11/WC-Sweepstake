"""The drink library: every normal and fun drink a home bar can make.

One drink per line: name | section | ingredients | how to make it.
Ingredients are library type ids (party/library_types.py), comma separated. "a/b" means either will do,
"?" marks a garnish or extra the drink still works without. Pantry items (ice, water, sugar,
sugar-syrup, salt) are always to hand.
"""

RECIPES = """
Negroni | Classic cocktails | gin, campari, sweet-vermouth, ?orange | 25ml each of gin, Campari and sweet vermouth. Stir over ice, orange peel.
Boulevardier | Classic cocktails | bourbon/rye, campari, sweet-vermouth, ?orange | 40ml bourbon, 25ml Campari, 25ml sweet vermouth. Stir over ice.
Americano | Classic cocktails | campari, sweet-vermouth, soda-water, ?orange | 35ml Campari, 35ml sweet vermouth over ice, top with soda.
Old Fashioned | Classic cocktails | bourbon/rye/whisky, bitters, sugar-syrup, ?orange | 50ml bourbon, 5ml sugar syrup, 2 dashes bitters. Stir over ice, orange peel.
Manhattan | Classic cocktails | rye/bourbon, sweet-vermouth, bitters, ?cherries | 50ml rye, 25ml sweet vermouth, 2 dashes bitters. Stir, strain, cherry.
Perfect Manhattan | Classic cocktails | rye/bourbon, sweet-vermouth, dry-vermouth, bitters | 50ml rye, 12ml each vermouth, dash bitters. Stir and strain.
Rob Roy | Classic cocktails | whisky, sweet-vermouth, bitters, ?cherries | 50ml Scotch, 25ml sweet vermouth, dash bitters. Stir and strain.
Rusty Nail | Classic cocktails | whisky, drambuie | 45ml Scotch, 25ml Drambuie over ice. Stir.
Godfather | Classic cocktails | whisky, amaretto | 45ml Scotch, 20ml amaretto over ice.
Godmother | Classic cocktails | vodka, amaretto | 45ml vodka, 20ml amaretto over ice.
French Connection | Classic cocktails | cognac, amaretto | 40ml cognac, 20ml amaretto over ice.
Sazerac | Classic cocktails | rye/cognac, absinthe, bitters, sugar-syrup, ?lemon | Rinse glass with absinthe. Stir 50ml rye, 5ml syrup, 3 dashes bitters. Strain, lemon peel.
Vieux Carré | Classic cocktails | rye, cognac, sweet-vermouth, benedictine, bitters | 25ml rye, 25ml cognac, 25ml sweet vermouth, 5ml Bénédictine, dashes of bitters. Stir.
Brooklyn | Classic cocktails | rye, dry-vermouth, maraschino | 50ml rye, 25ml dry vermouth, 7ml maraschino. Stir and strain.
Martinez | Classic cocktails | gin, sweet-vermouth, maraschino, bitters | 50ml gin, 25ml sweet vermouth, 5ml maraschino, dash bitters. Stir.
Bobby Burns | Classic cocktails | whisky, sweet-vermouth, benedictine | 50ml Scotch, 25ml sweet vermouth, 5ml Bénédictine. Stir and strain.
Blood and Sand | Classic cocktails | whisky, cherry-liqueur, sweet-vermouth, orange-juice | 25ml each of Scotch, cherry liqueur, sweet vermouth and orange juice. Shake.
Penicillin | Classic cocktails | whisky, lemon, honey, ?ginger | 50ml Scotch, 25ml lemon, 20ml honey syrup, a little ginger. Shake over ice.
Hanky Panky | Classic cocktails | gin, sweet-vermouth, ?bitters | 45ml gin, 45ml sweet vermouth. Stir and strain.
Last Word | Classic cocktails | gin, chartreuse, maraschino, lime | 20ml each of gin, Chartreuse, maraschino and lime. Shake and strain.
Corpse Reviver No. 2 | Classic cocktails | gin, triple-sec, lillet, lemon, ?absinthe | 20ml each of gin, orange liqueur, Lillet and lemon. Shake, absinthe rinse.
Aviation | Classic cocktails | gin, maraschino, lemon, ?creme-de-cassis | 50ml gin, 15ml maraschino, 20ml lemon. Shake and strain.
Bee's Knees | Classic cocktails | gin, lemon, honey | 50ml gin, 20ml lemon, 20ml honey syrup. Shake and strain.
Southside | Classic cocktails | gin, lime, mint, sugar-syrup | 50ml gin, 25ml lime, 15ml syrup, mint. Shake and strain.
Gimlet | Classic cocktails | gin, lime-cordial/lime | 50ml gin, 20ml lime cordial. Shake and strain.
Vodka Gimlet | Classic cocktails | vodka, lime-cordial/lime | 50ml vodka, 20ml lime cordial. Shake and strain.
Bramble | Classic cocktails | gin, lemon, creme-de-mure, sugar-syrup, ?berries | 50ml gin, 25ml lemon, 10ml syrup over crushed ice, drizzle 15ml blackberry liqueur.
Clover Club | Classic cocktails | gin, lemon, raspberries/raspberry-liqueur, egg-white, sugar-syrup | 50ml gin, 20ml lemon, raspberries, 15ml syrup, egg white. Dry shake, then shake on ice.
Pink Lady | Classic cocktails | gin, calvados, lemon, grenadine, egg-white | 40ml gin, 15ml calvados, 20ml lemon, 10ml grenadine, egg white. Shake hard.
White Lady | Classic cocktails | gin, triple-sec, lemon, ?egg-white | 40ml gin, 20ml orange liqueur, 20ml lemon. Shake and strain.
Sidecar | Classic cocktails | cognac, triple-sec, lemon | 50ml cognac, 20ml orange liqueur, 20ml lemon. Shake, sugar rim.
Between the Sheets | Classic cocktails | cognac, white-rum, triple-sec, lemon | 25ml cognac, 25ml white rum, 25ml orange liqueur, 15ml lemon. Shake.
Brandy Alexander | Classic cocktails | brandy, creme-de-cacao, cream, ?spices | 30ml each of brandy, crème de cacao and cream. Shake, nutmeg on top.
Stinger | Classic cocktails | brandy, creme-de-menthe | 50ml brandy, 20ml crème de menthe. Shake, serve over crushed ice.
Jack Rose | Classic cocktails | calvados, lime/lemon, grenadine | 50ml calvados, 20ml lime, 15ml grenadine. Shake and strain.
Bronx | Classic cocktails | gin, sweet-vermouth, dry-vermouth, orange-juice | 40ml gin, 10ml each vermouth, 20ml orange juice. Shake.
Tuxedo | Classic cocktails | gin, dry-vermouth, maraschino, ?absinthe, ?bitters | 40ml gin, 40ml dry vermouth, dash maraschino. Stir.
Hemingway Daiquiri | Classic cocktails | white-rum, maraschino, grapefruit-juice, lime | 50ml white rum, 10ml maraschino, 20ml grapefruit, 15ml lime. Shake.
El Presidente | Classic cocktails | white-rum/golden-rum, dry-vermouth, triple-sec, grenadine | 45ml rum, 20ml dry vermouth, 10ml orange liqueur, dash grenadine. Stir.
Mary Pickford | Classic cocktails | white-rum, pineapple-juice, maraschino, grenadine | 45ml white rum, 45ml pineapple, 5ml maraschino, 5ml grenadine. Shake.
Ward Eight | Classic cocktails | rye/bourbon, lemon, orange-juice, grenadine | 50ml rye, 15ml lemon, 15ml orange, 5ml grenadine. Shake.
Gold Rush | Classic cocktails | bourbon, lemon, honey | 50ml bourbon, 25ml lemon, 20ml honey syrup. Shake over ice.
Paper Plane | Classic cocktails | bourbon, aperol, lemon, ?campari | 25ml each of bourbon, Aperol, lemon (and Amaro if you have it). Shake.
Naked and Famous | Classic cocktails | mezcal/tequila, aperol, chartreuse, lime | 20ml each of mezcal, Aperol, Chartreuse and lime. Shake.
Paloma | Classic cocktails | tequila, grapefruit-juice, lime, soda-water/lemonade, salt | 50ml tequila, 75ml grapefruit, 10ml lime, top with soda. Salt rim.
Tequila Sunrise | Classic cocktails | tequila, orange-juice, grenadine | 50ml tequila, top with orange juice over ice, sink 15ml grenadine.
Vodka Sunrise | Classic cocktails | vodka, orange-juice, grenadine | 50ml vodka, orange juice, sink of grenadine.
Margarita | Classic cocktails | tequila, triple-sec, lime, ?salt | 50ml tequila, 25ml orange liqueur, 25ml lime. Shake, salt rim.
Tommy's Margarita | Classic cocktails | tequila, lime, honey/sugar-syrup | 50ml tequila, 25ml lime, 15ml agave or honey syrup. Shake over ice.
Frozen Margarita | Classic cocktails | tequila, triple-sec, lime | Blend 50ml tequila, 25ml orange liqueur, 25ml lime with a cup of ice.
Strawberry Margarita | Classic cocktails | tequila, triple-sec, lime, strawberries | Blend tequila, orange liqueur, lime and a handful of strawberries with ice.
Spicy Margarita | Classic cocktails | tequila, triple-sec, lime, hot-sauce | Margarita with a few dashes of hot sauce or a slice of chilli.
Passion Fruit Margarita | Classic cocktails | tequila, triple-sec, lime, passion-fruit | Margarita shaken with the pulp of a passion fruit.
Blue Margarita | Classic cocktails | tequila, blue-curacao, lime | 50ml tequila, 25ml blue curaçao, 25ml lime. Shake.
Mezcal Margarita | Classic cocktails | mezcal, triple-sec, lime | 50ml mezcal, 20ml orange liqueur, 25ml lime. Shake.
Mojito | Classic cocktails | white-rum, lime, mint, soda-water, sugar | Muddle mint, half a lime, 2 tsp sugar. Add 50ml white rum, crushed ice, top with soda.
Spiced Mojito | Classic cocktails | spiced-rum, lime, mint, soda-water, sugar | A mojito made with spiced rum.
Strawberry Mojito | Classic cocktails | white-rum, lime, mint, strawberries, soda-water, sugar | Muddle strawberries with the mint and lime.
Raspberry Mojito | Classic cocktails | white-rum, lime, mint, raspberries, soda-water, sugar | Muddle raspberries with the mint and lime.
Passion Fruit Mojito | Classic cocktails | white-rum, lime, mint, passion-fruit, soda-water, sugar | A mojito with passion fruit pulp.
Royal Mojito | Classic cocktails | white-rum, lime, mint, sparkling-wine, sugar | A mojito topped with sparkling wine instead of soda.
Mojito Pitcher | Wine and punches | white-rum, lime, mint, soda-water, lemonade, sugar | Jug of 300ml rum, 6 limes, mint, sugar, crushed ice, half soda half lemonade.
Caipirinha | Classic cocktails | cachaca, lime, sugar | Muddle half a lime in wedges with 2 tsp sugar, add 50ml cachaça and crushed ice.
Caipiroska | Classic cocktails | vodka, lime, sugar | A caipirinha made with vodka.
Pisco Sour | Sours | pisco, lime, egg-white, sugar-syrup, ?bitters | 60ml pisco, 25ml lime, 20ml syrup, egg white. Dry shake, shake, bitters on top.
Daiquiri | Classic cocktails | white-rum, lime, sugar-syrup | 50ml white rum, 25ml lime, 15ml syrup. Shake and strain.
Strawberry Daiquiri | Classic cocktails | white-rum, lime, strawberries, sugar-syrup | Blend 50ml rum, 20ml lime, 15ml syrup, strawberries and ice.
Banana Daiquiri | Classic cocktails | white-rum, lime, banana-liqueur, sugar-syrup | 50ml rum, 20ml banana liqueur, 20ml lime. Blend with ice.
Raspberry Daiquiri | Classic cocktails | white-rum, lime, raspberries, sugar-syrup | Blend rum, lime, syrup and raspberries with ice.
Dark and Stormy | Highballs | dark-rum/spiced-rum, ginger-beer, ?lime | 50ml dark rum over ice, top with ginger beer, lime wedge.
Cuba Libre | Highballs | rum, cola, lime | 50ml rum over ice, squeeze of lime, top with cola.
Rum and Coke | Highballs | rum, cola, ?lime | 50ml rum over ice, top with cola.
Spiced Rum and Coke | Highballs | spiced-rum, cola, ?lime | 50ml spiced rum, cola, lime.
Spiced Rum and Ginger | Highballs | spiced-rum, ginger-beer/ginger-ale, ?lime | 50ml spiced rum, ginger beer, lime.
Rum and Pineapple | Highballs | rum, pineapple-juice | 50ml rum over ice, top with pineapple juice.
Malibu and Pineapple | Highballs | coconut-rum, pineapple-juice | 50ml Malibu over ice, top with pineapple juice.
Malibu and Coke | Highballs | coconut-rum, cola | 50ml Malibu over ice, top with cola.
Malibu and Cranberry | Highballs | coconut-rum, cranberry-juice | 50ml Malibu over ice, top with cranberry.
Malibu and Lemonade | Highballs | coconut-rum, lemonade | 50ml Malibu over ice, top with lemonade.
Gin and Tonic | Highballs | gin, tonic, ?lime/lemon | 50ml gin over ice, top with tonic, lime or lemon.
Pink Gin and Tonic | Highballs | pink-gin, tonic, ?strawberries | 50ml pink gin, tonic, strawberries or lime.
Pink Gin and Lemonade | Highballs | pink-gin, lemonade | 50ml pink gin over ice, top with lemonade.
Flavoured Gin and Tonic | Highballs | flavoured-gin, tonic, ?lemon | 50ml flavoured gin, tonic, lemon.
Gin and Lemonade | Highballs | gin/flavoured-gin, lemonade | 50ml gin over ice, top with lemonade.
Gin and Ginger Ale | Highballs | gin, ginger-ale, ?lime | 50ml gin, ginger ale, lime.
Gin Rickey | Highballs | gin, lime, soda-water | 50ml gin, juice of half a lime, top with soda.
Gin Fizz | Sours | gin, lemon, sugar-syrup, soda-water, ?egg-white | Shake 50ml gin, 25ml lemon, 15ml syrup, strain, top with soda.
Tom Collins | Highballs | gin, lemon, sugar-syrup, soda-water | 50ml gin, 25ml lemon, 15ml syrup over ice, top with soda.
John Collins | Highballs | bourbon, lemon, sugar-syrup, soda-water | A Collins made with bourbon.
Vodka Collins | Highballs | vodka, lemon, sugar-syrup, soda-water | A Collins made with vodka.
Ramos Gin Fizz | Sours | gin, lemon, lime, cream, egg-white, sugar-syrup, soda-water | 50ml gin, 15ml each lemon and lime, 25ml cream, egg white, syrup. Shake long, top with soda.
Vodka Tonic | Highballs | vodka, tonic, ?lime | 50ml vodka, tonic, lime.
Vodka Lemonade | Highballs | vodka, lemonade, ?lime | 50ml vodka, lemonade, lime.
Vodka Soda | Highballs | vodka, soda-water, lime | 50ml vodka, soda, squeeze of lime.
Vodka Coke | Highballs | vodka, cola | 50ml vodka over ice, top with cola.
Vodka Cranberry | Highballs | vodka, cranberry-juice, ?lime | 50ml vodka, top with cranberry, lime.
Vodka Orange | Highballs | vodka, orange-juice | 50ml vodka, top with orange juice.
Vodka Red Bull | Highballs | vodka, energy-drink | 50ml vodka, a can of energy drink over ice.
Vodka Irn-Bru | Highballs | vodka, irn-bru | 50ml vodka over ice, top with Irn-Bru. A Scottish classic.
Vanilla Vodka and Coke | Highballs | vanilla-vodka, cola | 50ml vanilla vodka, top with cola.
Screwdriver | Highballs | vodka, orange-juice | 50ml vodka, orange juice over ice.
Harvey Wallbanger | Highballs | vodka, orange-juice, galliano | 50ml vodka, orange juice, float 15ml Galliano.
Greyhound | Highballs | vodka/gin, grapefruit-juice | 50ml vodka, top with grapefruit juice.
Salty Dog | Highballs | vodka/gin, grapefruit-juice, salt | A greyhound with a salted rim.
Sea Breeze | Highballs | vodka, cranberry-juice, grapefruit-juice | 50ml vodka, 100ml cranberry, 50ml grapefruit.
Bay Breeze | Highballs | vodka, cranberry-juice, pineapple-juice | 50ml vodka, cranberry and pineapple.
Cape Codder | Highballs | vodka, cranberry-juice, lime | 50ml vodka, cranberry, lime.
Madras | Highballs | vodka, cranberry-juice, orange-juice | 50ml vodka, cranberry and orange.
Woo Woo | Highballs | vodka, peach-schnapps, cranberry-juice | 40ml vodka, 20ml peach schnapps, top with cranberry.
Sex on the Beach | Highballs | vodka, peach-schnapps, orange-juice, cranberry-juice | 40ml vodka, 20ml peach schnapps, orange and cranberry juice.
Fuzzy Navel | Highballs | peach-schnapps, orange-juice | 50ml peach schnapps, top with orange juice.
Hairy Navel | Highballs | vodka, peach-schnapps, orange-juice | Fuzzy navel with 25ml vodka.
Moscow Mule | Highballs | vodka, ginger-beer, lime | 50ml vodka, half a lime, top with ginger beer.
London Mule | Highballs | gin, ginger-beer, lime | 50ml gin, lime, ginger beer.
Kentucky Mule | Highballs | bourbon, ginger-beer, lime | 50ml bourbon, lime, ginger beer.
Mexican Mule | Highballs | tequila, ginger-beer, lime | 50ml tequila, lime, ginger beer.
Irish Mule | Highballs | irish-whiskey, ginger-beer, lime | 50ml Irish whiskey, lime, ginger beer.
Gin Gin Mule | Highballs | gin, ginger-beer, lime, mint, sugar-syrup | Muddle mint, 50ml gin, 20ml lime, 10ml syrup, top with ginger beer.
Pink Gin Mule | Highballs | pink-gin, ginger-beer, lime | 50ml pink gin, lime, ginger beer.
Whisky Ginger | Highballs | whisky, ginger-ale/ginger-beer | 50ml whisky over ice, top with ginger ale.
Whisky and Coke | Highballs | whisky, cola | 50ml whisky over ice, top with cola.
Jack and Coke | Highballs | bourbon, cola | 50ml Jack Daniel's or bourbon over ice, top with cola.
Honey Jack and Cola | Highballs | honey-whiskey, cola | 50ml honey whiskey over ice, cola.
Honey Jack and Lemonade | Highballs | honey-whiskey, lemonade, ?lemon | 50ml honey whiskey, lemonade, lemon.
Honey Jack and Ginger | Highballs | honey-whiskey, ginger-ale/ginger-beer | 50ml honey whiskey, ginger ale.
Honey Jack and Apple | Highballs | honey-whiskey, apple-juice | 50ml honey whiskey, apple juice over ice.
Whisky Soda | Highballs | whisky, soda-water | 50ml whisky, top with soda.
Highball | Highballs | whisky, soda-water, ?lemon | 50ml Scotch, lots of ice, soda, lemon peel.
Whisky Mac | Classic cocktails | whisky, ?ginger | 40ml Scotch, 25ml ginger wine if you have it, no ice.
Bourbon and Apple | Highballs | bourbon, apple-juice | 50ml bourbon over ice, top with apple juice.
Fireball and Apple | Highballs | cinnamon-whisky, apple-juice | 50ml Fireball over ice, top with apple juice.
Fireball and Coke | Highballs | cinnamon-whisky, cola | 50ml Fireball over ice, cola.
Southern Comfort and Lemonade | Highballs | southern-comfort, lemonade, ?lime | 50ml Southern Comfort, lemonade, lime.
Southern Comfort and Coke | Highballs | southern-comfort, cola | 50ml Southern Comfort, cola.
Brandy and Coke | Highballs | brandy, cola | 50ml brandy over ice, cola.
Brandy and Ginger | Highballs | brandy, ginger-ale | 50ml brandy, ginger ale.
Horse's Neck | Highballs | brandy/bourbon, ginger-ale, bitters, lemon | 50ml brandy, dashes of bitters, ginger ale, long lemon peel.
Tequila and Lemonade | Highballs | tequila, lemonade, lime | 50ml tequila, lemonade, lime.
Tequila Soda | Highballs | tequila, soda-water, lime | 50ml tequila, soda, plenty of lime.
Batanga | Highballs | tequila, cola, lime, salt | 50ml tequila, lime, cola, salt rim.
Ranch Water | Highballs | tequila, lime, soda-water | 50ml tequila, 25ml lime, top with sparkling water.
Aperol and Soda | Highballs | aperol, soda-water, ?orange | 50ml Aperol, top with soda.
Campari and Soda | Highballs | campari, soda-water, ?orange | 50ml Campari, top with soda.
Campari and Orange | Highballs | campari, orange-juice | 50ml Campari, top with orange juice.
Garibaldi | Highballs | campari, orange-juice | 50ml Campari, fluffy freshly squeezed orange juice.
Amaretto and Coke | Highballs | amaretto, cola | 50ml amaretto over ice, cola.
Amaretto and Lemonade | Highballs | amaretto, lemonade | 50ml amaretto, lemonade.
Amaretto and Cranberry | Highballs | amaretto, cranberry-juice | 50ml amaretto, cranberry juice.
Peach Schnapps and Lemonade | Highballs | peach-schnapps, lemonade | 50ml peach schnapps, lemonade.
Peach and Cranberry | Highballs | peach-schnapps, cranberry-juice | 50ml peach schnapps, cranberry.
Midori and Lemonade | Highballs | melon-liqueur, lemonade | 50ml Midori, lemonade.
Blue Lagoon | Highballs | vodka, blue-curacao, lemonade | 40ml vodka, 20ml blue curaçao, top with lemonade.
Blue Hawaiian | Tiki and tropical | white-rum, blue-curacao, pineapple-juice, coconut-cream | 30ml rum, 20ml blue curaçao, 60ml pineapple, 30ml coconut cream. Shake or blend.
Pimm's Cup | Highballs | pimms, lemonade, ?cucumber, ?strawberries, ?mint, ?orange | 50ml Pimm's, 150ml lemonade, cucumber, strawberries, orange, mint.
Pimm's Royale | Spritzes and fizz | pimms, sparkling-wine, ?strawberries | 25ml Pimm's, top with sparkling wine.
Sloe Gin and Tonic | Highballs | sloe-gin, tonic | 50ml sloe gin, tonic.
Sloe Gin Fizz | Spritzes and fizz | sloe-gin, lemon, sugar-syrup, soda-water | 50ml sloe gin, 20ml lemon, 10ml syrup, top with soda.
Jägerbomb | Shots | jagermeister, energy-drink | Drop a 25ml shot of Jägermeister into half a glass of energy drink.
Jäger and Coke | Highballs | jagermeister, cola | 50ml Jägermeister, cola.
Limoncello Spritz | Spritzes and fizz | limoncello, prosecco/sparkling-wine, soda-water, ?mint | 50ml limoncello, 75ml prosecco, splash of soda.
Limoncello Tonic | Highballs | limoncello, tonic | 50ml limoncello, tonic, lemon.
Lillet Tonic | Highballs | lillet, tonic, ?orange | 50ml Lillet, tonic, orange slice.
Elderflower Collins | Highballs | gin, elderflower-cordial/elderflower-liqueur, lemon, soda-water | 50ml gin, 20ml elderflower, 20ml lemon, soda.
Ginger Gin Fizz | Highballs | gin, ginger-ale, lemon | 50ml gin, lemon, ginger ale.
Rum Punch Highball | Highballs | dark-rum, orange-juice, pineapple-juice, grenadine | 50ml dark rum, orange and pineapple juice, grenadine.
Long Island Iced Tea | Highballs | vodka, gin, white-rum, tequila, triple-sec, lemon, cola | 15ml each of vodka, gin, rum, tequila and orange liqueur, 25ml lemon, top with cola.
Long Beach Iced Tea | Highballs | vodka, gin, white-rum, tequila, triple-sec, lemon, cranberry-juice | Long Island with cranberry instead of cola.
Tokyo Iced Tea | Highballs | vodka, gin, white-rum, tequila, triple-sec, melon-liqueur, lemon, lemonade | Long Island with Midori and lemonade.
AMF | Highballs | vodka, gin, white-rum, tequila, blue-curacao, lemon, lemonade | Long Island with blue curaçao and lemonade.
Electric Lemonade | Highballs | vodka, blue-curacao, lemon, lemonade | 40ml vodka, 15ml blue curaçao, lemon, lemonade.
Tropical Itch | Tiki and tropical | bourbon, dark-rum, triple-sec, passion-fruit, lime, bitters | 30ml bourbon, 30ml dark rum, 15ml orange liqueur, passion fruit, lime. Shake, crushed ice.
Rum Swizzle | Tiki and tropical | dark-rum, golden-rum, orange-juice, pineapple-juice, grenadine, bitters | Two rums, orange and pineapple, grenadine, bitters. Swizzle with crushed ice.
Planter's Punch | Tiki and tropical | dark-rum, lime, sugar-syrup, grenadine, bitters, ?orange-juice | 60ml dark rum, 25ml lime, 15ml syrup, dash grenadine and bitters. Shake, crushed ice.
Mai Tai | Tiki and tropical | golden-rum/dark-rum, triple-sec, amaretto, lime, ?mint | 50ml aged rum, 15ml orange liqueur, 15ml amaretto (for orgeat), 25ml lime. Shake, crushed ice, mint.
Pina Colada | Tiki and tropical | white-rum, pineapple-juice, coconut-cream | 50ml rum, 100ml pineapple, 50ml coconut cream. Blend with ice.
Spiced Pina Colada | Tiki and tropical | spiced-rum, pineapple-juice, coconut-cream | A piña colada with spiced rum.
Malibu Colada | Tiki and tropical | coconut-rum, pineapple-juice, coconut-cream/cream | 50ml Malibu, 100ml pineapple, a little cream. Blend or shake.
Painkiller | Tiki and tropical | dark-rum, pineapple-juice, orange-juice, coconut-cream, ?spices | 60ml dark rum, 120ml pineapple, 30ml orange, 30ml coconut cream. Nutmeg on top.
Zombie | Tiki and tropical | white-rum, dark-rum, golden-rum, lime, grapefruit-juice, grenadine, ?absinthe | Three rums, lime, grapefruit, grenadine, dash of absinthe. Shake, crushed ice. Limit two.
Hurricane | Tiki and tropical | dark-rum, white-rum, passion-fruit, lime, orange-juice, grenadine | 50ml each rum, passion fruit, lime, orange juice, grenadine. Shake.
Jungle Bird | Tiki and tropical | dark-rum, campari, pineapple-juice, lime, sugar-syrup | 45ml dark rum, 20ml Campari, 45ml pineapple, 15ml lime, 15ml syrup. Shake.
Navy Grog | Tiki and tropical | dark-rum, white-rum, lime, grapefruit-juice, honey | Two rums, lime, grapefruit and honey. Shake, crushed ice.
Rum Runner | Tiki and tropical | white-rum, dark-rum, banana-liqueur, cherry-liqueur, pineapple-juice, orange-juice, grenadine | Shake everything, serve over ice.
Bahama Mama | Tiki and tropical | white-rum, coconut-rum, dark-rum, pineapple-juice, orange-juice, grenadine | Three rums with pineapple, orange and grenadine.
Scorpion | Tiki and tropical | white-rum, brandy, orange-juice, lemon, amaretto | 40ml rum, 20ml brandy, orange, lemon, amaretto. Blend or shake.
Bermuda Rum Swizzle | Tiki and tropical | dark-rum, golden-rum, pineapple-juice, orange-juice, grenadine, bitters | Two rums, pineapple, orange, grenadine, swizzled.
Pornstar Martini | Martinis | vanilla-vodka/vodka, passion-fruit-liqueur, passion-fruit, lime, sugar-syrup, ?prosecco | 40ml vanilla vodka, 15ml Passoa, a passion fruit, 15ml lime, 10ml syrup. Shake, prosecco shot on the side.
Espresso Martini | Martinis | vodka, coffee-liqueur, espresso/coffee, sugar-syrup | 50ml vodka, 25ml coffee liqueur, 25ml fresh espresso, 10ml syrup. Shake hard.
Baileys Espresso Martini | Martinis | vodka, irish-cream, espresso/coffee | 35ml vodka, 25ml Baileys, 25ml espresso. Shake hard.
Salted Caramel Espresso Martini | Martinis | vodka, coffee-liqueur, espresso/coffee, caramel-sauce, salt | Espresso martini with caramel sauce and a pinch of salt.
Dry Martini | Martinis | gin, dry-vermouth, ?olives/lemon | 60ml gin, 10ml dry vermouth. Stir and strain, olive or twist.
Vodka Martini | Martinis | vodka, dry-vermouth, ?olives/lemon | 60ml vodka, 10ml dry vermouth. Stir and strain.
Dirty Martini | Martinis | gin/vodka, dry-vermouth, olives | Martini with a splash of olive brine.
Vesper | Martinis | gin, vodka, lillet, ?lemon | 45ml gin, 15ml vodka, 7ml Lillet. Shake, lemon peel.
Gibson | Martinis | gin, dry-vermouth | Dry martini with a cocktail onion.
Cosmopolitan | Martinis | citrus-vodka/vodka, triple-sec, cranberry-juice, lime | 40ml citrus vodka, 15ml orange liqueur, 30ml cranberry, 15ml lime. Shake.
Lemon Drop | Martinis | vodka, triple-sec, lemon, sugar-syrup | 50ml vodka, 15ml orange liqueur, 25ml lemon, 10ml syrup. Shake, sugar rim.
Appletini | Martinis | vodka, apple-schnapps, ?apple-juice | 40ml vodka, 25ml sour apple schnapps. Shake.
French Martini | Martinis | vodka, raspberry-liqueur, pineapple-juice | 40ml vodka, 15ml Chambord, 50ml pineapple. Shake hard for foam.
Chocolate Martini | Martinis | vodka/vanilla-vodka, creme-de-cacao, ?irish-cream, ?chocolate-sauce | 40ml vodka, 30ml crème de cacao. Shake, chocolate sauce rim.
Raspberry Martini | Martinis | vodka, raspberry-liqueur, raspberries | Vodka, Chambord and fresh raspberries. Shake and strain.
Bramble Martini | Martinis | gin, creme-de-mure, lemon | 50ml gin, 20ml blackberry liqueur, 15ml lemon. Shake.
Watermelon Martini | Martinis | vodka, melon-liqueur, cranberry-juice, lime | 40ml vodka, 20ml Midori, cranberry, lime. Shake.
Elderflower Martini | Martinis | vodka/gin, elderflower-liqueur, lemon | 40ml vodka, 20ml elderflower liqueur, 15ml lemon. Shake.
Passion Fruit Martini | Martinis | vodka, passion-fruit, passion-fruit-liqueur/sugar-syrup, lime | Vodka, passion fruit, a little Passoa and lime. Shake.
Pink Gin Martini | Martinis | pink-gin, dry-vermouth/lillet | 50ml pink gin, 15ml vermouth. Stir and strain.
Breakfast Martini | Martinis | gin, triple-sec, lemon | 50ml gin, 15ml orange liqueur, 15ml lemon, a spoon of marmalade. Shake.
Gingerbread Martini | Martinis | vodka/vanilla-vodka, irish-cream, coffee-liqueur, spices | Vodka, Baileys, coffee liqueur and a pinch of cinnamon. Shake.
Mince Pie Martini | Martinis | brandy/spiced-rum, amaretto, cream, spices | Brandy, amaretto, cream, cinnamon and nutmeg. Shake.
Christmas Pudding Martini | Martinis | spiced-rum, irish-cream, amaretto, spices | Spiced rum, Baileys, amaretto, a pinch of cinnamon. Shake.
Cranberry Martini | Martinis | vodka, cranberry-juice, triple-sec | 50ml vodka, 30ml cranberry, 15ml orange liqueur. Shake.
Candy Cane Martini | Martinis | vanilla-vodka/vodka, creme-de-menthe, cream | Vanilla vodka, crème de menthe, cream. Shake, crushed candy cane rim.
Toffee Apple Martini | Martinis | vodka, apple-juice, butterscotch-schnapps | Vodka, apple juice and butterscotch schnapps. Shake.
Pineapple Martini | Martinis | vodka, pineapple-juice, sugar-syrup | Vodka, pineapple juice, a little syrup. Shake hard.
Strawberry Martini | Martinis | vodka, strawberries, sugar-syrup, lime | Muddled strawberries, vodka, lime, syrup. Shake.
Tequila Martini | Martinis | tequila, dry-vermouth | 60ml tequila, 15ml dry vermouth. Stir.
Whisky Sour | Sours | bourbon/whisky, lemon, sugar-syrup, ?egg-white, ?bitters | 50ml bourbon, 25ml lemon, 15ml syrup, egg white. Dry shake, shake, bitters.
Amaretto Sour | Sours | amaretto, lemon, sugar-syrup, ?egg-white | 50ml amaretto, 25ml lemon, 10ml syrup, egg white. Shake.
Bourbon Amaretto Sour | Sours | amaretto, bourbon, lemon, sugar-syrup, ?egg-white | 40ml amaretto, 20ml bourbon, lemon, syrup. Shake.
Honey Jack Sour | Sours | honey-whiskey, lemon, ?egg-white | 50ml honey whiskey, 25ml lemon, egg white. Shake.
Gin Sour | Sours | gin, lemon, sugar-syrup, ?egg-white | 50ml gin, 25ml lemon, 15ml syrup, egg white. Shake.
Pink Gin Sour | Sours | pink-gin, lemon, sugar-syrup, ?egg-white | 50ml pink gin, 25ml lemon, 15ml syrup. Shake.
Vodka Sour | Sours | vodka, lemon, sugar-syrup, ?egg-white | 50ml vodka, 25ml lemon, 15ml syrup. Shake.
Rum Sour | Sours | rum, lime, sugar-syrup, ?egg-white | 50ml rum, 25ml lime, 15ml syrup. Shake.
Tequila Sour | Sours | tequila, lime, sugar-syrup, ?egg-white | 50ml tequila, 25ml lime, 15ml syrup. Shake.
Brandy Sour | Sours | brandy, lemon, sugar-syrup, ?egg-white | 50ml brandy, 25ml lemon, 15ml syrup. Shake.
Midori Sour | Sours | melon-liqueur, lemon, ?vodka, ?soda-water | 40ml Midori, 20ml vodka, 25ml lemon. Shake, top with a little soda.
Apple Sour | Sours | apple-schnapps, lemon, ?egg-white | 50ml apple schnapps, 25ml lemon. Shake.
Disaronno Sour | Sours | amaretto, lemon, ?egg-white | 50ml amaretto, 25ml lemon. Shake.
New York Sour | Sours | bourbon/rye, lemon, sugar-syrup, red-wine, ?egg-white | Whisky sour with 20ml red wine floated on top.
Sloe Gin Sour | Sours | sloe-gin, lemon, sugar-syrup, ?egg-white | 50ml sloe gin, 25ml lemon, 10ml syrup. Shake.
Limoncello Sour | Sours | limoncello, lemon, ?egg-white | 40ml limoncello, 20ml lemon. Shake.
Aperol Sour | Sours | aperol, lemon, sugar-syrup, ?egg-white | 50ml Aperol, 25ml lemon, 10ml syrup. Shake.
Campari Sour | Sours | campari, lemon, sugar-syrup, ?egg-white | 40ml Campari, 25ml lemon, 15ml syrup. Shake.
Southern Comfort Sour | Sours | southern-comfort, lemon, ?egg-white | 50ml Southern Comfort, 25ml lemon. Shake.
Jäger Sour | Sours | jagermeister, lemon, sugar-syrup | 40ml Jägermeister, 25ml lemon, 10ml syrup. Shake.
Whiskey Smash | Sours | bourbon, lemon, mint, sugar-syrup | Muddle lemon and mint, 50ml bourbon, 15ml syrup. Shake, crushed ice.
Mint Julep | Classic cocktails | bourbon, mint, sugar-syrup | Muddle mint with 10ml syrup, 60ml bourbon, crushed ice, stir.
Brandy Crusta | Classic cocktails | cognac, triple-sec, maraschino, lemon, bitters | 45ml cognac, 7ml orange liqueur, 7ml maraschino, 15ml lemon. Shake, sugar rim.
French 75 | Spritzes and fizz | gin, lemon, sugar-syrup, champagne/prosecco | 25ml gin, 15ml lemon, 10ml syrup, shaken, topped with fizz.
French 76 | Spritzes and fizz | vodka, lemon, sugar-syrup, sparkling-wine | A French 75 made with vodka.
French 95 | Spritzes and fizz | bourbon, lemon, sugar-syrup, sparkling-wine | A French 75 made with bourbon.
Aperol Spritz | Spritzes and fizz | aperol, prosecco/sparkling-wine, soda-water, ?orange | 75ml prosecco, 50ml Aperol, splash of soda over ice, orange slice.
Campari Spritz | Spritzes and fizz | campari, prosecco/sparkling-wine, soda-water | 75ml prosecco, 50ml Campari, splash of soda.
Hugo Spritz | Spritzes and fizz | elderflower-cordial/elderflower-liqueur, prosecco/sparkling-wine, soda-water, mint, lime | 20ml elderflower, 100ml prosecco, soda, mint and lime.
Elderflower Spritz | Spritzes and fizz | flavoured-gin/gin, elderflower-cordial/elderflower-liqueur, prosecco/sparkling-wine, soda-water | 25ml gin, 15ml elderflower, prosecco, soda.
Pink Gin Spritz | Spritzes and fizz | pink-gin, prosecco/sparkling-wine, lemonade/soda-water, ?strawberries | 35ml pink gin, prosecco, lemonade.
St Germain Spritz | Spritzes and fizz | elderflower-liqueur, prosecco/sparkling-wine, soda-water | 40ml elderflower liqueur, 60ml prosecco, 60ml soda.
Lillet Spritz | Spritzes and fizz | lillet, prosecco/sparkling-wine, soda-water | 50ml Lillet, prosecco, soda.
Negroni Sbagliato | Spritzes and fizz | campari, sweet-vermouth, prosecco/sparkling-wine | 25ml Campari, 25ml sweet vermouth, top with prosecco.
Kir | Spritzes and fizz | white-wine, creme-de-cassis | 10ml crème de cassis, top with white wine.
Kir Royale | Spritzes and fizz | sparkling-wine, creme-de-cassis | 10ml crème de cassis, top with fizz.
Kir Imperial | Spritzes and fizz | sparkling-wine, raspberry-liqueur | 10ml Chambord, top with fizz.
Bellini | Spritzes and fizz | prosecco/sparkling-wine, peach-schnapps | 25ml peach schnapps or peach purée, top with prosecco.
Rossini | Spritzes and fizz | prosecco/sparkling-wine, strawberries | Strawberry purée topped with prosecco.
Mimosa | Spritzes and fizz | sparkling-wine, orange-juice | Half orange juice, half fizz.
Buck's Fizz | Spritzes and fizz | sparkling-wine, orange-juice | Two parts fizz, one part orange juice.
Poinsettia | Spritzes and fizz | sparkling-wine, cranberry-juice, ?triple-sec | 50ml cranberry, top with fizz.
Cranberry Fizz | Spritzes and fizz | prosecco/sparkling-wine, cranberry-juice | Prosecco with a splash of cranberry.
Apple Fizz | Spritzes and fizz | prosecco/sparkling-wine, apple-juice | Prosecco with a splash of apple juice.
Grand Mimosa | Spritzes and fizz | sparkling-wine, orange-juice, triple-sec | Mimosa with 15ml orange liqueur.
Champagne Cocktail | Spritzes and fizz | champagne/sparkling-wine, cognac/brandy, bitters, sugar | Sugar cube soaked in bitters, 15ml cognac, top with fizz.
Death in the Afternoon | Spritzes and fizz | absinthe, sparkling-wine | 20ml absinthe, top slowly with fizz.
Prosecco Mojito | Spritzes and fizz | white-rum, lime, mint, prosecco, sugar | Mojito topped with prosecco.
Sparkling Pink Gin | Spritzes and fizz | pink-gin, sparkling-wine | 25ml pink gin, top with fizz.
Limoncello Prosecco | Spritzes and fizz | limoncello, prosecco | 25ml limoncello, top with prosecco.
Chambord Royale | Spritzes and fizz | raspberry-liqueur, sparkling-wine | 15ml Chambord, top with fizz.
Midori Fizz | Spritzes and fizz | melon-liqueur, sparkling-wine | 25ml Midori, top with fizz.
Passion Fruit Fizz | Spritzes and fizz | passion-fruit-liqueur, sparkling-wine, ?passion-fruit | 20ml Passoa, top with fizz.
Snowball Royale | Spritzes and fizz | advocaat, sparkling-wine | 50ml advocaat, top with fizz.
Black Velvet | Beer and cider | stout, champagne/sparkling-wine | Half stout, half fizz.
Sgroppino | Spritzes and fizz | vodka, prosecco, lemon, ice-cream | Whisk lemon sorbet or ice cream with vodka and prosecco.
Pink Aperol Spritz | Spritzes and fizz | aperol, pink-gin, prosecco, soda-water | A splash of pink gin in an Aperol spritz.
Rosé Spritz | Spritzes and fizz | rose-wine, soda-water/lemonade, ?strawberries | Rosé over ice, top with soda.
Red Wine Spritzer | Wine and punches | red-wine, lemonade/soda-water | Red wine over ice, top with lemonade.
White Wine Spritzer | Wine and punches | white-wine, soda-water/lemonade | White wine over ice, top with soda.
Rosé Lemonade | Wine and punches | rose-wine, lemonade | Rosé and lemonade over ice.
Tinto de Verano | Wine and punches | red-wine, lemonade | Half red wine, half lemonade, ice and lemon.
Kalimotxo | Wine and punches | red-wine, cola | Half red wine, half cola, ice.
Sangria | Wine and punches | red-wine, brandy/triple-sec, orange-juice, lemonade, ?orange, ?lemon | Jug of red wine, 50ml brandy, orange juice, chopped fruit, top with lemonade.
White Sangria | Wine and punches | white-wine, triple-sec/peach-schnapps, lemonade, ?orange, ?berries | Jug of white wine, liqueur, fruit and lemonade.
Cava Sangria | Wine and punches | cava/sparkling-wine, triple-sec, orange-juice, ?strawberries | Cava, orange liqueur, orange juice and fruit in a jug.
Mulled Wine | Hot drinks | red-wine, spices, ?orange, ?brandy, sugar | Warm red wine with spices, orange and sugar. Don't boil. Splash of brandy.
Mulled White Wine | Hot drinks | white-wine, spices, honey, ?orange | Warm white wine with honey and spices.
Mulled Cider | Hot drinks | cider, spices, ?orange, ?brandy | Warm cider with spices and orange.
Glühwein with Rum | Hot drinks | red-wine, spices, rum, sugar | Mulled wine with a shot of rum.
Wassail | Hot drinks | cider/apple-juice, spices, orange-juice, ?brandy | Warm cider and orange juice with spices.
Hot Toddy | Hot drinks | whisky, honey, lemon, ?spices | 40ml whisky, 1 tbsp honey, lemon, top with hot water.
Honey Jack Hot Toddy | Hot drinks | honey-whiskey, lemon, ?spices | 40ml honey whiskey, lemon and hot water.
Rum Toddy | Hot drinks | rum, honey, lemon | 40ml rum, honey, lemon, hot water.
Irish Coffee | Hot drinks | irish-whiskey/whisky, coffee, sugar, cream | 40ml Irish whiskey, hot coffee, sugar, lightly whipped cream floated on top.
Baileys Coffee | Hot drinks | irish-cream, coffee, ?squirty-cream | 50ml Baileys in hot coffee.
Calypso Coffee | Hot drinks | coffee-liqueur, rum, coffee, ?cream/squirty-cream | Tia Maria and rum in hot coffee, cream on top.
Spanish Coffee | Hot drinks | brandy, coffee-liqueur, coffee, ?squirty-cream | Brandy and coffee liqueur in hot coffee.
Amaretto Coffee | Hot drinks | amaretto, coffee, ?squirty-cream | 40ml amaretto in hot coffee.
Baileys Hot Chocolate | Hot drinks | irish-cream, hot-chocolate, ?squirty-cream | 50ml Baileys in hot chocolate, cream on top.
Spiked Hot Chocolate | Hot drinks | spiced-rum/brandy/whisky, hot-chocolate, ?squirty-cream | A shot of your choice in hot chocolate.
Honey Jack Hot Chocolate | Hot drinks | honey-whiskey, hot-chocolate, ?squirty-cream | 40ml honey whiskey in hot chocolate.
Mint Hot Chocolate | Hot drinks | creme-de-menthe, hot-chocolate, ?squirty-cream | 25ml crème de menthe in hot chocolate.
Orange Hot Chocolate | Hot drinks | triple-sec, hot-chocolate, ?squirty-cream | 25ml orange liqueur in hot chocolate.
Hazelnut Hot Chocolate | Hot drinks | hazelnut-liqueur, hot-chocolate, ?squirty-cream | 35ml Frangelico in hot chocolate.
Amaretto Hot Chocolate | Hot drinks | amaretto, hot-chocolate, ?squirty-cream | 35ml amaretto in hot chocolate.
Hot Buttered Rum | Hot drinks | dark-rum/spiced-rum, sugar, spices | 50ml rum, butter, brown sugar and spices, top with hot water.
Hot Apple Cider with Spiced Rum | Hot drinks | apple-juice/cider, spiced-rum, spices | Warm apple juice with spices and spiced rum.
Tom and Jerry | Hot drinks | rum, brandy, milk, egg-white, sugar, spices | Rum and brandy in hot milk with whisked egg and nutmeg.
Hot Port | Hot drinks | port, lemon, sugar, ?spices | Port, lemon and sugar, top with hot water.
Snowball | Creamy and dessert | advocaat, lemonade, lime | 50ml advocaat, squeeze of lime, top with lemonade.
White Russian | Creamy and dessert | vodka, coffee-liqueur, cream/milk | 50ml vodka, 25ml coffee liqueur over ice, float cream.
Black Russian | Classic cocktails | vodka, coffee-liqueur | 50ml vodka, 25ml coffee liqueur over ice.
Dirty Russian | Highballs | vodka, coffee-liqueur, cola | Black Russian topped with cola.
Mudslide | Creamy and dessert | vodka, coffee-liqueur, irish-cream, ?cream | 25ml each of vodka, coffee liqueur and Baileys. Shake over ice.
Frozen Mudslide | Creamy and dessert | vodka, coffee-liqueur, irish-cream, ice-cream | Blend the mudslide with ice cream.
Baileys on Ice | Creamy and dessert | irish-cream | 50ml Baileys over ice.
Baileys and Milk | Creamy and dessert | irish-cream, milk | 50ml Baileys, cold milk over ice.
Baileys Milkshake | Creamy and dessert | irish-cream, ice-cream, milk | Blend Baileys, ice cream and milk.
Grasshopper | Creamy and dessert | creme-de-menthe, creme-de-cacao, cream | 25ml each of crème de menthe, crème de cacao and cream. Shake.
Golden Cadillac | Creamy and dessert | galliano, creme-de-cacao, cream | 25ml each Galliano, crème de cacao and cream. Shake.
Pink Squirrel | Creamy and dessert | amaretto, creme-de-cacao, cream, grenadine | Amaretto, cacao and cream with grenadine. Shake.
Alexander | Creamy and dessert | gin, creme-de-cacao, cream | 30ml each gin, crème de cacao and cream. Shake.
Toblerone | Creamy and dessert | coffee-liqueur, irish-cream, hazelnut-liqueur, cream, ?honey | 20ml each Kahlua, Baileys, Frangelico and cream, a little honey. Shake.
Brandy Eggnog | Creamy and dessert | brandy, milk, cream, egg-white, sugar, spices | Brandy, milk, cream, egg and sugar, shaken, nutmeg.
Eggnog | Creamy and dessert | rum/brandy/bourbon, milk, cream, egg-white, sugar, spices | Spirit, milk, cream, egg and sugar, shaken, nutmeg.
Coquito | Creamy and dessert | white-rum, coconut-cream, milk, spices | Rum, coconut cream, milk and cinnamon. Blend and chill.
Bushwacker | Creamy and dessert | dark-rum, coffee-liqueur, creme-de-cacao, coconut-cream, milk | Blend with ice.
Brandy Alexander Milkshake | Creamy and dessert | brandy, creme-de-cacao, ice-cream | Blend brandy, cacao and ice cream.
Irish Cream Martini | Creamy and dessert | irish-cream, vodka | 50ml Baileys, 25ml vodka. Shake over ice.
Orgasm | Creamy and dessert | amaretto, coffee-liqueur, irish-cream | 25ml each amaretto, coffee liqueur and Baileys over ice.
Screaming Orgasm | Creamy and dessert | vodka, amaretto, coffee-liqueur, irish-cream | Orgasm with 25ml vodka.
Banana Split | Creamy and dessert | banana-liqueur, creme-de-cacao, cream | Banana liqueur, cacao and cream. Shake.
Strawberries and Cream | Creamy and dessert | tequila-rose, strawberries, ?vodka | Strawberry cream liqueur over ice with strawberries.
Salted Caramel White Russian | Creamy and dessert | vodka, coffee-liqueur, cream, caramel-sauce | White Russian with caramel sauce.
Chocolate Orange | Creamy and dessert | triple-sec, irish-cream, ?chocolate-sauce | Orange liqueur and Baileys over ice.
Affogato | Creamy and dessert | ice-cream, espresso/coffee, ?amaretto | Scoop of ice cream, hot espresso and a shot of amaretto.
Licor 43 Milk | Creamy and dessert | vanilla-liqueur, milk | Licor 43 over ice with cold milk.
Carajillo | Hot drinks | vanilla-liqueur, espresso/coffee | 50ml Licor 43 shaken with espresso over ice.
Kahlua Cola Float | Creamy and dessert | coffee-liqueur, cola, ice-cream | Kahlua and cola poured over ice cream.
B-52 | Shots | coffee-liqueur, irish-cream, triple-sec | Layer coffee liqueur, Baileys, then orange liqueur.
B-53 | Shots | coffee-liqueur, irish-cream, sambuca | Layer coffee liqueur, Baileys, sambuca.
Baby Guinness | Shots | coffee-liqueur, irish-cream | Coffee liqueur with a Baileys float.
Slippery Nipple | Shots | sambuca, irish-cream | Sambuca with a Baileys float.
Buttery Nipple | Shots | butterscotch-schnapps, irish-cream | Butterscotch schnapps with a Baileys float.
Cement Mixer | Shots | irish-cream, lime | Baileys with a splash of lime. Swirl and drink.
Brain Haemorrhage | Shots | peach-schnapps, irish-cream, grenadine | Peach schnapps, Baileys float, drops of grenadine.
Kamikaze | Shots | vodka, triple-sec, lime | Equal vodka, orange liqueur, lime. Shake.
Lemon Drop Shot | Shots | vodka, lemon, sugar | Vodka shot, lemon wedge dipped in sugar.
Tequila Slammer | Shots | tequila, lemonade | Tequila topped with lemonade, slam and drink.
Tequila Shot | Shots | tequila, salt, lime | Salt, tequila, lime.
Mezcal Shot | Shots | mezcal, orange | Mezcal with an orange slice.
Sambuca Shot | Shots | sambuca | A chilled shot of sambuca.
Jäger Shot | Shots | jagermeister | Ice cold Jägermeister.
Fireball Shot | Shots | cinnamon-whisky | A chilled Fireball.
Apple Sourz Shot | Shots | apple-schnapps | A chilled sour apple shot.
Vodka Shot | Shots | vodka | Ice cold vodka.
Limoncello Shot | Shots | limoncello | Ice cold limoncello.
Baileys Shot | Shots | irish-cream | A chilled Baileys.
Pickleback | Shots | whisky/bourbon | Whiskey shot chased with pickle brine.
Washington Apple | Shots | bourbon/whisky, apple-schnapps, cranberry-juice | Equal parts, shaken.
Green Tea Shot | Shots | irish-whiskey, peach-schnapps, lemonade, lemon | Irish whiskey, peach schnapps, sour mix, splash of lemonade.
White Tea Shot | Shots | vodka, peach-schnapps, lemonade, lemon | Vodka, peach schnapps, sour mix, lemonade.
Lemon Meringue Shot | Shots | vanilla-vodka/limoncello, lemon, ?squirty-cream | Vanilla vodka, lemon, a squirt of cream.
Jam Doughnut | Shots | irish-cream, raspberry-liqueur/cherry-liqueur, sugar | Chambord with Baileys float, sugar rim.
Chocolate Cake Shot | Shots | vodka/vanilla-vodka, hazelnut-liqueur, lemon, sugar | Vanilla vodka and Frangelico, lemon wedge dipped in sugar.
Pornstar Shot | Shots | vanilla-vodka/vodka, passion-fruit-liqueur, lime | Vanilla vodka, Passoa and lime. Shake.
Raspberry Kamikaze | Shots | vodka, raspberry-liqueur, lime | Vodka, Chambord and lime. Shake.
Blue Kamikaze | Shots | vodka, blue-curacao, lime | Vodka, blue curaçao, lime. Shake.
Purple Nurple | Shots | coconut-rum, blue-curacao, cranberry-juice | Malibu, blue curaçao and cranberry.
Mind Eraser | Shots | vodka, coffee-liqueur, soda-water | Coffee liqueur, vodka, soda. Through a straw, fast.
Flaming Sambuca | Shots | sambuca, ?coffee | Sambuca with coffee beans. Only light it if you're careful.
Tequila Rose Shot | Shots | tequila-rose | Chilled strawberry cream liqueur.
Kinky Rainbow | Shots | vodka, cranberry-juice, peach-schnapps, blue-curacao | Layered colourful shot.
Snakebite Shot | Shots | jagermeister, sambuca | Jäger and sambuca.
Liquid Cocaine | Shots | jagermeister, cinnamon-whisky, peach-schnapps | Equal parts. Shake.
Irish Car Bomb | Shots | stout, irish-whiskey, irish-cream | Half pint stout, drop in Irish whiskey and Baileys shot.
Skittle Bomb | Shots | triple-sec, energy-drink | Orange liqueur shot dropped into energy drink.
Sour Apple Bomb | Shots | apple-schnapps, energy-drink | Apple schnapps dropped into energy drink.
Vegas Bomb | Shots | whisky, peach-schnapps, cranberry-juice, energy-drink | Crown, peach schnapps, cranberry, dropped into energy drink.
Duck Fart | Shots | coffee-liqueur, irish-cream, whisky | Layered coffee liqueur, Baileys and whisky.
Mexican Flag | Shots | grenadine, melon-liqueur, tequila | Layered grenadine, Midori and tequila.
Alabama Slammer | Shots | southern-comfort, amaretto, sloe-gin, orange-juice | Equal parts, shaken.
Melon Ball | Shots | vodka, melon-liqueur, pineapple-juice | Vodka, Midori, pineapple. Shake.
Brain Freeze | Shots | irish-cream, creme-de-menthe | Baileys and crème de menthe.
Absinthe Drip | Classic cocktails | absinthe, sugar | Slow drip iced water over a sugar cube into 30ml absinthe.
Lager Shandy | Beer and cider | lager, lemonade | Half lager, half lemonade.
Ale Shandy | Beer and cider | ale, lemonade | Half ale, half lemonade.
Cider Shandy | Beer and cider | cider, lemonade | Half cider, half lemonade.
Lager Top | Beer and cider | lager, lemonade | A pint of lager with a splash of lemonade.
Snakebite | Beer and cider | lager, cider, ?blackcurrant-cordial | Half lager, half cider.
Snakebite and Black | Beer and cider | lager, cider, blackcurrant-cordial | Snakebite with a dash of blackcurrant.
Cider and Black | Beer and cider | cider, blackcurrant-cordial | Cider with a splash of blackcurrant.
Lager and Lime | Beer and cider | lager, lime-cordial | Lager with a splash of lime cordial.
Black and Tan | Beer and cider | ale, stout | Ale with stout floated on top.
Michelada | Beer and cider | lager, lime, hot-sauce, worcestershire, salt, ?tomato-juice | Salted rim, lime, hot sauce, Worcestershire, top with lager.
Chelada | Beer and cider | lager, lime, salt | Lager with lime over ice, salted rim.
Beermosa | Beer and cider | lager, orange-juice | Lager with a splash of orange juice.
Radler | Beer and cider | lager, lemonade/grapefruit-juice | Lager and citrus soda.
Diesel | Beer and cider | lager, cider, blackcurrant-cordial | Lager, cider and blackcurrant.
Boilermaker | Beer and cider | beer, whisky | A beer with a shot of whisky on the side.
Corona and Lime | Beer and cider | lager, lime | Bottle of lager with a wedge of lime.
Tequila Beer | Beer and cider | lager, tequila, lime | A lager with a splash of tequila and lime.
Mulled Ale | Hot drinks | ale, spices, honey | Warm ale with honey and spices.
Stout Float | Beer and cider | stout, ice-cream | Stout poured over vanilla ice cream.
Guinness and Black | Beer and cider | stout, blackcurrant-cordial | Stout with a dash of blackcurrant.
Cider Spritz | Beer and cider | cider, prosecco/sparkling-wine | Half cider, half fizz.
Apple Cider Mule | Beer and cider | cider, vodka, ginger-beer, lime | Vodka, cider, ginger beer and lime.
Red Wine | Wine and punches | red-wine | A glass of red.
White Wine | Wine and punches | white-wine | A chilled glass of white.
Rosé | Wine and punches | rose-wine | A chilled glass of rosé.
Prosecco | Wine and punches | prosecco | A glass of prosecco.
Champagne | Wine and punches | champagne | A glass of champagne.
Port and Lemon | Wine and punches | port, lemonade/lemon | Port topped with lemonade.
Port and Tonic | Wine and punches | port, tonic, ?mint | White or ruby port with tonic over ice.
Sherry Cobbler | Wine and punches | sherry, sugar, orange, ?berries | Sherry over crushed ice with sugar and fruit.
Bishop | Hot drinks | port, orange, spices | Warm port with orange and cloves.
Smoking Bishop | Hot drinks | port, red-wine, orange, spices, sugar | Warm port and red wine with roasted oranges and spices.
Fish House Punch | Wine and punches | dark-rum, brandy, peach-schnapps, lemon, sugar, tea | Rum, cognac, peach, lemon and sugar, lengthened with cold tea.
Rum Punch | Wine and punches | dark-rum/golden-rum, lime, sugar-syrup, orange-juice, pineapple-juice, grenadine | One sour, two sweet, three strong, four weak: lime, syrup, rum, juice.
Jungle Juice | Wine and punches | vodka, white-rum, orange-juice, pineapple-juice, cranberry-juice, lemonade | A big bowl of vodka, rum, juices and lemonade.
Christmas Punch | Wine and punches | spiced-rum/brandy, cranberry-juice, orange-juice, ginger-ale/lemonade, ?orange | Spiced rum, cranberry, orange and ginger ale in a bowl with fruit.
Prosecco Punch | Wine and punches | prosecco, triple-sec/peach-schnapps, cranberry-juice/orange-juice, ?berries | Prosecco, liqueur and juice in a jug with fruit.
Pink Gin Punch | Wine and punches | pink-gin, lemonade, cranberry-juice, ?strawberries | Pink gin, lemonade and cranberry in a jug.
Gin Punch | Wine and punches | gin, lemon, sugar-syrup, soda-water, ?cucumber | Gin, lemon, syrup and soda in a jug with cucumber.
Whisky Punch | Wine and punches | whisky, apple-juice, ginger-ale, lemon, ?spices | Whisky, apple juice and ginger ale with lemon.
Tequila Punch | Wine and punches | tequila, grapefruit-juice, lime, soda-water | Paloma in a jug.
Pimm's Jug | Wine and punches | pimms, lemonade, ?cucumber, ?strawberries, ?orange, ?mint | A jug of Pimm's with fruit and lemonade.
Sangria Blanca | Wine and punches | white-wine, peach-schnapps, lemonade, ?orange | White wine, peach schnapps, lemonade and fruit.
Aperol Punch | Wine and punches | aperol, prosecco, orange-juice, soda-water | Aperol spritz for a crowd.
Hot Gin Punch | Hot drinks | gin, white-wine, honey, lemon, spices | Warm gin, wine, honey and lemon with spices.
Bloody Mary | Classic cocktails | vodka, tomato-juice, lemon, worcestershire, hot-sauce, salt | 50ml vodka, 150ml tomato, lemon, Worcestershire, hot sauce, salt and pepper.
Virgin Mary | Alcohol free | tomato-juice, lemon, worcestershire, hot-sauce | A Bloody Mary without vodka.
Bloody Maria | Classic cocktails | tequila, tomato-juice, lime, worcestershire, hot-sauce | A Bloody Mary with tequila.
Red Snapper | Classic cocktails | gin, tomato-juice, lemon, worcestershire, hot-sauce | A Bloody Mary with gin.
Bull Shot | Classic cocktails | vodka, worcestershire, hot-sauce, lemon | Vodka with beef stock, Worcestershire and spice.
Shirley Temple | Alcohol free | ginger-ale/lemonade, grenadine, ?cherries | Ginger ale or lemonade with grenadine and a cherry.
Roy Rogers | Alcohol free | cola, grenadine | Cola with grenadine and a cherry.
Arnold Palmer | Alcohol free | tea, lemon, sugar | Half iced tea, half lemonade made with lemon and sugar.
Virgin Mojito | Alcohol free | lime, mint, soda-water, sugar | Mint, lime and sugar muddled, crushed ice, top with soda.
Virgin Pina Colada | Alcohol free | pineapple-juice, coconut-cream | Blend pineapple and coconut cream with ice.
Virgin Mule | Alcohol free | ginger-beer, lime, ?mint | Ginger beer with lime and mint.
Nojito Spritz | Alcohol free | elderflower-cordial, soda-water, lime, mint | Elderflower, soda, lime and mint.
Elderflower Fizz | Alcohol free | elderflower-cordial, soda-water/lemonade, ?cucumber | Elderflower cordial topped with soda.
Cranberry Spritz | Alcohol free | cranberry-juice, soda-water/lemonade, lime | Cranberry and soda with lime.
Virgin Sea Breeze | Alcohol free | cranberry-juice, grapefruit-juice | Cranberry and grapefruit over ice.
Virgin Sunrise | Alcohol free | orange-juice, grenadine | Orange juice with grenadine.
Virgin Mary Pickford | Alcohol free | pineapple-juice, grenadine | Pineapple and grenadine, shaken.
Pineapple Cooler | Alcohol free | pineapple-juice, lemonade, lime | Pineapple and lemonade with lime.
Apple Cooler | Alcohol free | apple-juice, soda-water/ginger-ale, ?mint | Apple juice with soda and mint.
Ginger Fizz | Alcohol free | ginger-ale, lime, mint | Ginger ale, lime and mint.
Lemon Lime and Bitters | Alcohol free | lemonade, lime-cordial/lime, bitters | Lemonade, lime and a few dashes of bitters.
Virgin Bellini | Alcohol free | apple-juice/lemonade, raspberries/strawberries | Fruit purée topped with sparkling juice.
Virgin Espresso Martini | Alcohol free | espresso/coffee, sugar-syrup | Espresso and syrup shaken hard over ice.
Iced Coffee | Alcohol free | coffee, milk, sugar-syrup | Cold coffee, milk and syrup over ice.
Hot Chocolate | Hot drinks | hot-chocolate, ?squirty-cream | Hot chocolate, cream on top.
Mulled Apple Juice | Hot drinks | apple-juice, spices, ?orange | Warm apple juice with spices.
Hot Ribena | Hot drinks | blackcurrant-cordial | Blackcurrant cordial with hot water.
Irn-Bru Float | Alcohol free | irn-bru, ice-cream | Irn-Bru poured over vanilla ice cream.
Coke Float | Alcohol free | cola, ice-cream | Cola over vanilla ice cream.
Strawberry Lemonade | Alcohol free | lemonade, strawberries, lemon | Muddled strawberries, lemon and lemonade.
Raspberry Lemonade | Alcohol free | lemonade, raspberries, lemon | Muddled raspberries, lemon and lemonade.
Passion Fruit Cooler | Alcohol free | passion-fruit, lemonade/soda-water, lime | Passion fruit pulp, lime and lemonade.
Cucumber Cooler | Alcohol free | cucumber, lime, soda-water, mint, sugar-syrup | Muddled cucumber, mint, lime, syrup and soda.
Orange Spritz | Alcohol free | orange-juice, soda-water | Orange juice and soda water.
Tonic and Bitters | Alcohol free | tonic, bitters, lime | Tonic, bitters and lime over ice.
Cinderella | Alcohol free | orange-juice, pineapple-juice, lemon, grenadine, soda-water | Orange, pineapple, lemon, grenadine, topped with soda.
Pussyfoot | Alcohol free | orange-juice, lemon, lime, grenadine, egg-white | Shaken citrus and grenadine with egg white.
Virgin Colada Smoothie | Alcohol free | pineapple-juice, coconut-cream, strawberries | Pineapple, coconut and strawberries blended.
Milkshake | Alcohol free | ice-cream, milk | Ice cream blended with milk.
Pink Lemonade | Alcohol free | lemonade, cranberry-juice | Lemonade with cranberry.
Cherry Cola | Alcohol free | cola, grenadine/cherries | Cola with grenadine.
Spiced Apple Rum Cooler | Highballs | spiced-rum, apple-juice, lemonade | Spiced rum, cloudy apple, lemonade.
Pink Gin Cranberry | Highballs | pink-gin, cranberry-juice, lemonade | Pink gin, cranberry and lemonade.
Honey Cranberry Cooler | Highballs | honey-whiskey, cranberry-juice, lemonade | Honey whiskey, cranberry and lemonade.
Elderflower Apple Cooler | Highballs | flavoured-gin/gin, apple-juice, lemonade | Gin, apple juice and lemonade.
Vodka Fruit Punch | Wine and punches | vodka, cranberry-juice, orange-juice, lemonade | Vodka, cranberry, orange and lemonade.
Cranberry Vodka Fizz | Highballs | vodka, cranberry-juice, lemonade | Vodka, cranberry and lemonade.
Elderflower Cranberry | Highballs | flavoured-gin/gin, cranberry-juice, lemonade | Gin, cranberry and lemonade.
Apple Prosecco | Spritzes and fizz | prosecco, apple-juice | Prosecco and cloudy apple.
Gin and Elderflower Tonic | Highballs | gin, elderflower-cordial, tonic | Gin, a splash of elderflower, tonic.
Gin and Grapefruit | Highballs | gin, grapefruit-juice, tonic/soda-water | Gin, grapefruit, tonic.
Gin and Cranberry | Highballs | gin, cranberry-juice | Gin and cranberry over ice.
Gin and Apple | Highballs | gin, apple-juice | Gin and apple juice over ice.
Gin and Orange | Highballs | gin, orange-juice | Gin and orange over ice.
Gin and Bitter Lemon | Highballs | gin, lemonade, lemon | Gin, lemonade and lemon.
Gin Spritz | Spritzes and fizz | gin, prosecco, soda-water | Gin, prosecco and soda.
Vodka and Apple | Highballs | vodka, apple-juice | Vodka and apple juice.
Vodka and Pineapple | Highballs | vodka, pineapple-juice | Vodka and pineapple juice.
Vodka and Ginger Ale | Highballs | vodka, ginger-ale | Vodka and ginger ale.
Vodka and Grapefruit | Highballs | vodka, grapefruit-juice | Vodka and grapefruit.
Vodka Lime and Soda | Highballs | vodka, lime-cordial/lime, soda-water | Vodka, lime and soda.
Vodka Lime and Lemonade | Highballs | vodka, lime, lemonade | Vodka, fresh lime and lemonade.
Rum and Ginger Ale | Highballs | rum, ginger-ale | Rum and ginger ale.
Rum and Orange | Highballs | rum, orange-juice | Rum and orange juice.
Rum and Cranberry | Highballs | rum, cranberry-juice | Rum and cranberry.
Rum and Lemonade | Highballs | rum, lemonade | Rum and lemonade.
Rum and Apple | Highballs | spiced-rum/rum, apple-juice | Rum and apple juice.
Whisky and Lemonade | Highballs | whisky, lemonade | Whisky and lemonade.
Whisky and Apple | Highballs | whisky, apple-juice | Whisky and apple over ice.
Whisky and Irn-Bru | Highballs | whisky, irn-bru | Whisky and Irn-Bru. Very Scottish.
Bourbon and Ginger | Highballs | bourbon, ginger-ale/ginger-beer | Bourbon and ginger ale.
Tequila and Orange | Highballs | tequila, orange-juice | Tequila and orange juice.
Tequila and Pineapple | Highballs | tequila, pineapple-juice | Tequila and pineapple.
Tequila and Cranberry | Highballs | tequila, cranberry-juice | Tequila and cranberry.
Tequila and Grapefruit | Highballs | tequila, grapefruit-juice | Tequila and grapefruit.
Brandy and Lemonade | Highballs | brandy, lemonade | Brandy and lemonade.
Amaretto and Orange | Highballs | amaretto, orange-juice | Amaretto and orange juice.
Amaretto and Ginger | Highballs | amaretto, ginger-ale | Amaretto and ginger ale.
Kahlua and Coke | Highballs | coffee-liqueur, cola | Coffee liqueur and cola.
Kahlua and Milk | Creamy and dessert | coffee-liqueur, milk | Coffee liqueur and milk over ice.
Sambuca and Coke | Highballs | sambuca, cola | Sambuca and cola.
Midori and Pineapple | Highballs | melon-liqueur, pineapple-juice | Midori and pineapple.
Peach Schnapps and Orange | Highballs | peach-schnapps, orange-juice | Peach schnapps and orange.
Apple Schnapps and Lemonade | Highballs | apple-schnapps, lemonade | Apple schnapps and lemonade.
Chambord and Lemonade | Highballs | raspberry-liqueur, lemonade | Chambord and lemonade.
Blue Curaçao Lemonade | Highballs | blue-curacao, lemonade | Blue curaçao and lemonade.
Passoa and Lemonade | Highballs | passion-fruit-liqueur, lemonade | Passoa and lemonade.
Passoa and Orange | Highballs | passion-fruit-liqueur, orange-juice | Passoa and orange.
Aperol and Tonic | Highballs | aperol, tonic | Aperol and tonic over ice.
Campari Tonic | Highballs | campari, tonic | Campari and tonic.
Vermouth and Tonic | Highballs | sweet-vermouth/dry-vermouth, tonic | Vermouth and tonic with an orange slice.
Sherry and Tonic | Highballs | sherry, tonic | Dry sherry and tonic.
Southern Comfort and Cranberry | Highballs | southern-comfort, cranberry-juice | Southern Comfort and cranberry.
Pink Gin and Ginger Ale | Highballs | pink-gin, ginger-ale | Pink gin and ginger ale.
Pink Gin and Prosecco | Spritzes and fizz | pink-gin, prosecco | Pink gin topped with prosecco.
Jack Honey and Cranberry | Highballs | honey-whiskey, cranberry-juice | Honey whiskey and cranberry.
Fireball and Cranberry | Highballs | cinnamon-whisky, cranberry-juice | Fireball and cranberry.
Fireball and Ginger | Highballs | cinnamon-whisky, ginger-ale | Fireball and ginger ale.
Coconut Rum and Orange | Highballs | coconut-rum, orange-juice | Malibu and orange.
Baileys and Coffee Liqueur | Creamy and dessert | irish-cream, coffee-liqueur | Baileys and coffee liqueur over ice.
Absinthe Frappé | Classic cocktails | absinthe, sugar-syrup, mint | Absinthe, syrup and mint over crushed ice.
Gin Basil Smash | Sours | gin, lemon, sugar-syrup | 50ml gin, 25ml lemon, 15ml syrup and a handful of basil. Shake hard.
Charlie Chaplin | Classic cocktails | sloe-gin, peach-schnapps, lime | Equal parts sloe gin, apricot or peach and lime.
Japanese Slipper | Classic cocktails | melon-liqueur, triple-sec, lemon | Equal Midori, orange liqueur, lemon. Shake.
Singapore Sling | Tiki and tropical | gin, cherry-liqueur, benedictine, triple-sec, pineapple-juice, lime, grenadine, bitters | 30ml gin, 15ml cherry liqueur, a little each of the rest, 120ml pineapple. Shake.
Hawaiian | Tiki and tropical | gin, triple-sec, pineapple-juice | Gin, orange liqueur and pineapple. Shake.
Saturn | Tiki and tropical | gin, passion-fruit, lemon, amaretto | Gin, passion fruit, lemon and amaretto. Blend.
Mexican Firing Squad | Classic cocktails | tequila, lime, grenadine, bitters, soda-water | 60ml tequila, lime, grenadine, bitters, soda.
El Diablo | Highballs | tequila, creme-de-cassis, lime, ginger-beer | Tequila, cassis, lime, ginger beer.
Brandy Smash | Sours | brandy, mint, sugar-syrup, lemon | Brandy, mint, syrup, lemon on crushed ice.
Pink Panther | Creamy and dessert | gin, grenadine, cream | Gin, grenadine and cream. Shake.
Fluffy Duck | Creamy and dessert | advocaat, gin, triple-sec, lemonade | Advocaat, gin, orange liqueur and lemonade.
Bombardino | Hot drinks | advocaat, brandy, ?squirty-cream | Warm advocaat and brandy, cream on top.
Velvet Hammer | Creamy and dessert | triple-sec, creme-de-cacao, cream | Orange liqueur, cacao and cream. Shake.
Midnight Snowstorm | Hot drinks | creme-de-menthe, hot-chocolate, squirty-cream | Crème de menthe in hot chocolate, piled with cream.
Nutty Irishman | Creamy and dessert | irish-cream, hazelnut-liqueur | Baileys and Frangelico over ice.
Nutty Irish Coffee | Hot drinks | irish-cream, hazelnut-liqueur, coffee | Baileys and Frangelico in hot coffee.
Dublin Drop | Shots | irish-cream, irish-whiskey | Baileys and Irish whiskey.
Grinchy Green Punch | Wine and punches | melon-liqueur, vodka, lemonade, pineapple-juice | Midori, vodka, pineapple and lemonade in a jug.
Reindeer Fuel | Highballs | vodka, energy-drink, cranberry-juice | Vodka, energy drink and cranberry.
Elf Juice | Highballs | vodka, melon-liqueur, lemonade | Vodka, Midori and lemonade. Very green.
Santa's Little Helper | Highballs | spiced-rum, ginger-beer, cranberry-juice, lime | Spiced rum, cranberry, ginger beer and lime.
Snowman's Nose | Highballs | orange-juice, vodka, triple-sec | Vodka, orange liqueur and orange juice.
Krampus Kicker | Highballs | cinnamon-whisky, ginger-beer, lime | Fireball, ginger beer and lime.
Candy Cane Fizz | Spritzes and fizz | creme-de-menthe, prosecco, grenadine | A drop of crème de menthe and grenadine topped with prosecco.
Christmas Mule | Highballs | vodka, cranberry-juice, ginger-beer, lime | Vodka, cranberry, ginger beer and lime.
Gingerbread White Russian | Creamy and dessert | vodka, coffee-liqueur, cream, spices | White Russian with a pinch of ginger and cinnamon.
Hogmanay Hot Toddy | Hot drinks | whisky, honey, lemon, spices | Scotch, honey, lemon, a clove, hot water.
Rudolph's Nose | Spritzes and fizz | prosecco, cranberry-juice, raspberry-liqueur | Prosecco with cranberry and a splash of Chambord.
Mistletoe Margarita | Classic cocktails | tequila, triple-sec, cranberry-juice, lime | Margarita with a splash of cranberry.
Yule Mule | Highballs | bourbon, ginger-beer, apple-juice, lime | Bourbon, apple juice, ginger beer and lime.
Frosty the Snowman | Creamy and dessert | vanilla-vodka/vodka, irish-cream, cream, ?coconut-rum | Vanilla vodka, Baileys and cream. Shake.
Jack Frost | Creamy and dessert | vodka, blue-curacao, coconut-cream, pineapple-juice | Vodka, blue curaçao, coconut and pineapple. Blend.
Holly Jolly Spritz | Spritzes and fizz | aperol, cranberry-juice, prosecco | Aperol, cranberry, prosecco.
Winter Sangria | Wine and punches | red-wine, brandy, cranberry-juice, orange-juice, spices | Red wine, brandy, cranberry, orange and spices.
Cranberry Gin Fizz | Spritzes and fizz | gin, cranberry-juice, lemon, soda-water | Gin, cranberry, lemon and soda.
Spiced Cranberry Rum Punch | Wine and punches | spiced-rum, cranberry-juice, apple-juice, lime | Spiced rum, cranberry, apple and lime.
Chocolate Orange Martini | Martinis | vodka, triple-sec, creme-de-cacao | Vodka, orange liqueur and cacao. Shake.
Bourbon Eggnog | Creamy and dessert | bourbon, milk, cream, egg-white, sugar, spices | Bourbon eggnog with nutmeg.
Hot Chocolate Martini | Hot drinks | vodka, creme-de-cacao, hot-chocolate | Vodka and cacao in hot chocolate.
Kahlua Hot Chocolate | Hot drinks | coffee-liqueur, hot-chocolate, ?squirty-cream | Coffee liqueur in hot chocolate.
Peppermint White Russian | Creamy and dessert | vodka, coffee-liqueur, creme-de-menthe, cream | White Russian with crème de menthe.
Cherry Bakewell | Shots | amaretto, cherry-liqueur, ?squirty-cream | Amaretto and cherry liqueur shot.
Bakewell Sour | Sours | amaretto, cherry-liqueur, lemon, ?egg-white | Amaretto, cherry liqueur and lemon. Shake.
Pina Gingerada | Tiki and tropical | spiced-rum, pineapple-juice, ginger-beer, lime | Spiced rum, pineapple and ginger beer.
Coconut Mojito | Tiki and tropical | coconut-rum, lime, mint, soda-water, sugar | Mojito with Malibu.
Tropical Rum Punch | Wine and punches | white-rum, coconut-rum, pineapple-juice, orange-juice, grenadine | Two rums, pineapple, orange and grenadine.
Caribbean Breeze | Tiki and tropical | dark-rum, banana-liqueur, pineapple-juice, cranberry-juice, lime | Rum, banana, pineapple, cranberry and lime.
Banana Colada | Tiki and tropical | white-rum, banana-liqueur, pineapple-juice, coconut-cream | Piña colada with banana liqueur.
Blue Curaçao Colada | Tiki and tropical | white-rum, blue-curacao, pineapple-juice, coconut-cream | Blue piña colada.
Pineapple Daiquiri | Classic cocktails | white-rum, pineapple-juice, lime, sugar-syrup | Daiquiri with pineapple. Shake.
Grapefruit Paloma Spritz | Spritzes and fizz | tequila, grapefruit-juice, prosecco | Tequila and grapefruit topped with prosecco.
Raspberry Collins | Highballs | gin, raspberries, lemon, sugar-syrup, soda-water | Muddled raspberries, gin, lemon, syrup, soda.
Strawberry Gin Smash | Sours | gin/pink-gin, strawberries, lemon, mint, sugar-syrup | Muddled strawberries and mint, gin, lemon, syrup. Shake.
Bee's Knees Spritz | Spritzes and fizz | gin, honey, lemon, prosecco | Bee's knees topped with prosecco.
Earl Grey Gin Fizz | Highballs | gin, tea, lemon, sugar-syrup, soda-water | Gin with cold Earl Grey, lemon, syrup and soda.
Long Vodka | Highballs | vodka, lime-cordial, lemonade, bitters | Vodka, lime cordial, bitters, lemonade.
Bitter Lemon Spritz | Highballs | campari/aperol, lemonade | Bitter aperitif topped with lemonade.
Spaghett | Beer and cider | lager, aperol, lemon | A lager with a shot of Aperol and lemon.
Dirty Shirley | Highballs | vodka, lemonade, grenadine, ?cherries | Vodka, lemonade and grenadine.
Dirty Roy Rogers | Highballs | spiced-rum, cola, grenadine | Spiced rum, cola and grenadine.
Tequila Mockingbird | Classic cocktails | tequila, creme-de-menthe, lime | Tequila, crème de menthe and lime. Shake.
Gin Cucumber Cooler | Highballs | gin, cucumber, lime, tonic | Gin, cucumber, lime and tonic.
Cucumber Gimlet | Classic cocktails | gin, cucumber, lime, sugar-syrup | Muddled cucumber, gin, lime, syrup. Shake.
Gin Smash | Sours | gin, lemon, mint, sugar-syrup | Gin, lemon, mint and syrup on crushed ice.
Rum Old Fashioned | Classic cocktails | dark-rum/golden-rum, bitters, sugar-syrup, ?orange | 50ml aged rum, syrup and bitters, stirred over ice.
Tequila Old Fashioned | Classic cocktails | tequila, bitters, honey | Tequila, a little honey and bitters, stirred.
Brandy Old Fashioned | Classic cocktails | brandy, bitters, sugar, orange, cherries | Muddled orange, cherry, sugar and bitters, brandy, ice.
Honey Old Fashioned | Classic cocktails | whisky, bitters, honey, orange | Scotch, honey, bitters and orange peel.
Irish Old Fashioned | Classic cocktails | irish-whiskey, bitters, sugar-syrup | Irish whiskey old fashioned.
Honey Jack Old Fashioned | Classic cocktails | honey-whiskey, bitters, ?orange | Honey whiskey with bitters over ice.
Revolver | Classic cocktails | bourbon, coffee-liqueur, bitters, ?orange | 50ml bourbon, 15ml coffee liqueur, orange bitters. Stir.
Black Manhattan | Classic cocktails | rye/bourbon, jagermeister, bitters | Rye with Jägermeister in place of vermouth. Stir.
Kentucky Buck | Highballs | bourbon, strawberries, lemon, ginger-beer | Muddled strawberry, bourbon, lemon, ginger beer.
Presbyterian | Highballs | whisky, ginger-ale, soda-water | Scotch with half ginger ale, half soda.
Mamie Taylor | Highballs | whisky, lime, ginger-beer | Scotch, lime and ginger beer.
Cameron's Kick | Classic cocktails | whisky, irish-whiskey, lemon, amaretto | Scotch, Irish whiskey, lemon and a little amaretto. Shake.
Algonquin | Classic cocktails | rye, dry-vermouth, pineapple-juice | Rye, dry vermouth and pineapple. Shake.
Scofflaw | Classic cocktails | rye/bourbon, dry-vermouth, lemon, grenadine | Rye, dry vermouth, lemon, grenadine. Shake.
Blackberry Bourbon Smash | Sours | bourbon, berries, lemon, mint, sugar-syrup | Muddled berries and mint, bourbon, lemon, syrup.
Apple Jack | Highballs | calvados/brandy, apple-juice, ginger-ale | Apple brandy, apple juice and ginger ale.
Calvados Tonic | Highballs | calvados, tonic | Calvados and tonic with an apple slice.
Pisco Punch | Tiki and tropical | pisco, pineapple-juice, lemon, sugar-syrup | Pisco, pineapple, lemon and syrup. Shake.
Chilcano | Highballs | pisco, ginger-ale, lime, bitters | Pisco, lime, bitters, ginger ale.
Batida | Tiki and tropical | cachaca, coconut-cream, sugar | Cachaça, coconut and sugar, blended.
Rabo de Galo | Classic cocktails | cachaca, sweet-vermouth | Cachaça and sweet vermouth over ice.
Grand Margarita | Classic cocktails | tequila, triple-sec, lime, orange-juice | Margarita with a splash of orange.
Cadillac Margarita | Classic cocktails | tequila, triple-sec, lime | Margarita with Grand Marnier floated on top.
Tequila Smash | Sours | tequila, lime, mint, sugar-syrup | Tequila, lime, mint, syrup on crushed ice.
Mezcal Negroni | Classic cocktails | mezcal, campari, sweet-vermouth | A Negroni with mezcal.
White Negroni | Classic cocktails | gin, lillet, ?dry-vermouth | Gin and Lillet with a bitter liqueur if you have one. Stir.
Pink Negroni | Classic cocktails | pink-gin, aperol, sweet-vermouth | Pink gin, Aperol and vermouth. Stir.
Spritz Negroni | Spritzes and fizz | gin, campari, sweet-vermouth, soda-water | A Negroni lengthened with soda.
Cardinale | Classic cocktails | gin, campari, dry-vermouth | Gin, Campari and dry vermouth. Stir.
Old Pal | Classic cocktails | rye, campari, dry-vermouth | Rye, Campari and dry vermouth. Stir.
Jasmine | Classic cocktails | gin, triple-sec, campari, lemon | Gin, orange liqueur, Campari and lemon. Shake.
Gin Daisy | Sours | gin, lemon, grenadine, soda-water | Gin, lemon, grenadine and a splash of soda.
Tom Collins Royale | Spritzes and fizz | gin, lemon, sugar-syrup, prosecco | Collins topped with prosecco.
Polish Martini | Martinis | vodka, honey, apple-juice | Vodka, honey and apple juice. Stir.
Russian Spring Punch | Spritzes and fizz | vodka, lemon, creme-de-cassis, sugar-syrup, sparkling-wine | Vodka, lemon, cassis, syrup, topped with fizz.
Flirtini | Martinis | vodka, triple-sec, pineapple-juice, sparkling-wine | Vodka, orange liqueur and pineapple topped with fizz.
Metropolitan | Martinis | vodka, cranberry-juice, lime, sweet-vermouth | Cosmopolitan with vermouth. Shake.
Kiss Me Quick | Martinis | vodka, raspberry-liqueur, prosecco | Vodka and Chambord topped with prosecco.
Lemon Meringue Martini | Martinis | vanilla-vodka/vodka, limoncello, lemon, cream | Vanilla vodka, limoncello, lemon and cream. Shake.
Peach Martini | Martinis | vodka, peach-schnapps, cranberry-juice/orange-juice | Vodka, peach schnapps and a splash of juice. Shake.
Melon Martini | Martinis | vodka, melon-liqueur, lime | Vodka, Midori and lime. Shake.
Cherry Martini | Martinis | vodka, cherry-liqueur, lime | Vodka, cherry liqueur, lime. Shake.
Coffee Martini | Martinis | coffee-liqueur, espresso/coffee | Coffee liqueur and espresso shaken hard.
Tiramisu Martini | Martinis | coffee-liqueur, irish-cream, cream, espresso/coffee | Coffee liqueur, Baileys, cream and espresso. Shake.
Amaretto Espresso | Martinis | amaretto, espresso/coffee, vodka | Amaretto, vodka and espresso shaken.
Rum Espresso Martini | Martinis | spiced-rum/dark-rum, coffee-liqueur, espresso/coffee | Espresso martini with spiced rum.
Tequila Espresso Martini | Martinis | tequila, coffee-liqueur, espresso/coffee | Espresso martini with tequila.
Chocolate Espresso Martini | Martinis | vodka, coffee-liqueur, creme-de-cacao, espresso/coffee | Espresso martini with crème de cacao.
Frozen Pina Colada | Tiki and tropical | white-rum, pineapple-juice, coconut-cream | Piña colada blended with lots of ice.
Frozen Strawberry Daiquiri | Tiki and tropical | white-rum, strawberries, lime, sugar-syrup | Blend rum, strawberries, lime, syrup and ice.
Frozen Mojito | Tiki and tropical | white-rum, lime, mint, sugar-syrup | Blend rum, lime, mint, syrup and ice.
Frosé | Spritzes and fizz | rose-wine, strawberries, sugar-syrup | Blend frozen rosé with strawberries and syrup.
Frozen Aperol Spritz | Spritzes and fizz | aperol, prosecco, orange-juice | Blend Aperol, prosecco, orange and ice.
Slushie Margarita | Classic cocktails | tequila, triple-sec, lime, sugar-syrup | Blend with lots of ice.
Bourbon Lemonade | Highballs | bourbon, lemon, lemonade | Bourbon, lemon and lemonade.
Spiked Arnold Palmer | Highballs | vodka/bourbon, tea, lemon, sugar | Spirit, iced tea and lemon.
Long Tall Sally | Highballs | gin, triple-sec, lemon, lemonade | Gin, orange liqueur, lemon and lemonade.
Rum Collins | Highballs | white-rum, lemon, sugar-syrup, soda-water | Rum Collins.
Tequila Collins | Highballs | tequila, lemon, sugar-syrup, soda-water | Tequila Collins.
Pink Gin Collins | Highballs | pink-gin, lemon, sugar-syrup, soda-water | Pink gin Collins.
Sloe Gin Collins | Highballs | sloe-gin, lemon, soda-water | Sloe gin, lemon and soda.
Limoncello Collins | Highballs | limoncello, gin, lemon, soda-water | Limoncello, gin, lemon and soda.
Peach Collins | Highballs | peach-schnapps, gin, lemon, soda-water | Peach schnapps, gin, lemon, soda.
Cranberry Collins | Highballs | vodka, cranberry-juice, lemon, soda-water | Vodka, cranberry, lemon and soda.
Mint Collins | Highballs | gin, mint, lemon, sugar-syrup, soda-water | Gin, mint, lemon, syrup, soda.
Absinthe and Lemonade | Highballs | absinthe, lemonade | A splash of absinthe topped with lemonade.
Ouzo and Water | Classic cocktails | ouzo | Ouzo with iced water, it turns cloudy.
Ouzo and Lemonade | Highballs | ouzo, lemonade | Ouzo and lemonade.
Galliano Hot Shot | Shots | galliano, coffee, ?cream | Galliano, hot coffee and a cream float.
Chartreuse Swizzle | Tiki and tropical | chartreuse, pineapple-juice, lime, ?passion-fruit-liqueur | Chartreuse, pineapple and lime over crushed ice.
Drambuie and Ginger | Highballs | drambuie, ginger-ale | Drambuie and ginger ale.
Benedictine and Brandy | Classic cocktails | benedictine, brandy | Equal parts, over ice or neat.
Jägermeister Mule | Highballs | jagermeister, ginger-beer, lime | Jäger, ginger beer and lime.
Sambuca Sour | Sours | sambuca, lemon, ?egg-white | Sambuca and lemon. Shake.
Baileys Colada | Creamy and dessert | irish-cream, coconut-rum, pineapple-juice | Baileys, Malibu and pineapple. Shake.
Baileys Mint Chocolate | Creamy and dessert | irish-cream, creme-de-menthe, ?chocolate-sauce | Baileys and crème de menthe over ice.
Strawberry Baileys Shake | Creamy and dessert | irish-cream, strawberries, ice-cream | Blend Baileys, strawberries and ice cream.
Advocaat and Cherry Brandy | Creamy and dessert | advocaat, cherry-liqueur | Advocaat with cherry brandy.
Butterscotch Martini | Martinis | vodka, butterscotch-schnapps, irish-cream | Vodka, butterscotch and Baileys. Shake.
Apple Crumble Martini | Martinis | vanilla-vodka/vodka, apple-juice, butterscotch-schnapps, spices | Vanilla vodka, apple, butterscotch and cinnamon. Shake.
Key Lime Pie | Martinis | vanilla-vodka/vodka, lime, cream, sugar-syrup | Vanilla vodka, lime, cream and syrup. Shake.
Raspberry Ripple | Creamy and dessert | raspberry-liqueur, vanilla-vodka/vodka, cream | Chambord, vanilla vodka and cream. Shake.
Cherry Coke Float with Bourbon | Creamy and dessert | bourbon, cola, ice-cream, cherries | Bourbon, cola and ice cream with a cherry.
Bellini Royale | Spritzes and fizz | peach-schnapps, champagne | Peach and champagne.
Champagne Mojito | Spritzes and fizz | white-rum, lime, mint, champagne, sugar | Mojito topped with champagne.
Prosecco Margarita | Spritzes and fizz | tequila, lime, triple-sec, prosecco | Margarita topped with prosecco.
Aperol Margarita | Classic cocktails | tequila, aperol, lime | Tequila, Aperol and lime. Shake.
Elderflower Margarita | Classic cocktails | tequila, elderflower-liqueur/elderflower-cordial, lime | Tequila, elderflower and lime. Shake.
Cranberry Margarita | Classic cocktails | tequila, triple-sec, lime, cranberry-juice | Margarita with cranberry.
Pineapple Margarita | Classic cocktails | tequila, triple-sec, lime, pineapple-juice | Margarita with pineapple.
Melon Margarita | Classic cocktails | tequila, melon-liqueur, lime | Tequila, Midori and lime. Shake.
Gin Margarita | Classic cocktails | gin, triple-sec, lime | Margarita made with gin.
"""
