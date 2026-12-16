"""Ingredient types for the drink library, and how a stock item's name maps onto one.

A type can have a parent: a recipe that asks for the parent is satisfied by any of its children
(spiced rum counts as rum, espresso counts as coffee). Flavoured gins and flavoured whiskies have
no parent on purpose: a Negroni wants a plain gin, so recipes that suit them name them directly.
Pantry items (ice, water, sugar, salt) are assumed to be in every kitchen.
"""

from __future__ import annotations

import re

# id, label, parent, group, keywords that recognise it in a stock item's name (lowercase, most specific first)
TYPES: list[tuple[str, str, str | None, str, tuple[str, ...]]] = [
    # Spirits
    ("vodka", "Vodka", None, "Spirits", ("vodka", "smirnoff", "absolut", "grey goose", "russian standard", "glen's")),
    ("vanilla-vodka", "Vanilla vodka", "vodka", "Spirits", ("vanilla vodka",)),
    ("citrus-vodka", "Citrus vodka", "vodka", "Spirits", ("citrus vodka", "citron", "lemon vodka")),
    ("gin", "Gin", None, "Spirits", ("gin", "gordon", "tanqueray", "bombay", "hendrick", "beefeater", "edinburgh gin")),
    ("pink-gin", "Pink gin", None, "Spirits", ("pink gin", "rhubarb gin", "strawberry gin", "raspberry gin")),
    ("flavoured-gin", "Flavoured gin", None, "Spirits", ("elderflower gin", "orange gin", "lemon gin", "flavoured gin", "parma violet gin")),
    ("sloe-gin", "Sloe gin", None, "Liqueurs", ("sloe gin",)),
    ("rum", "Rum", None, "Spirits", ("rum",)),
    ("white-rum", "White rum", "rum", "Spirits", ("white rum", "bacardi", "havana club 3", "light rum", "silver rum")),
    ("golden-rum", "Golden rum", "rum", "Spirits", ("golden rum", "gold rum", "aged rum", "havana club 7", "appleton")),
    ("dark-rum", "Dark rum", "rum", "Spirits", ("dark rum", "black rum", "myers", "lamb's", "goslings", "navy rum")),
    ("spiced-rum", "Spiced rum", "rum", "Spirits", ("spiced rum", "captain morgan", "kraken", "sailor jerry", "bumbu")),
    ("coconut-rum", "Coconut rum", None, "Liqueurs", ("malibu", "coconut rum")),
    ("tequila", "Tequila", None, "Spirits", ("tequila", "jose cuervo", "patron", "el jimador", "olmeca", "espolon")),
    ("mezcal", "Mezcal", None, "Spirits", ("mezcal",)),
    ("whisky", "Whisky", None, "Spirits", ("whisky", "whiskey", "scotch", "famous grouse", "bell's", "johnnie walker", "glenfiddich", "monkey shoulder")),
    ("bourbon", "Bourbon", "whisky", "Spirits", ("bourbon", "jack daniel", "jim beam", "maker's mark", "buffalo trace", "woodford", "wild turkey")),
    ("irish-whiskey", "Irish whiskey", "whisky", "Spirits", ("irish whiskey", "jameson", "bushmills", "tullamore")),
    ("rye", "Rye whiskey", "whisky", "Spirits", ("rye",)),
    ("honey-whiskey", "Honey whiskey", None, "Spirits", ("honey jack", "jack daniel's honey", "honey whiskey", "honey whisky")),
    ("cinnamon-whisky", "Cinnamon whisky", None, "Spirits", ("fireball", "cinnamon whisk")),
    ("brandy", "Brandy", None, "Spirits", ("brandy",)),
    ("cognac", "Cognac", "brandy", "Spirits", ("cognac", "hennessy", "courvoisier", "remy martin", "martell")),
    ("calvados", "Calvados", "brandy", "Spirits", ("calvados", "apple brandy")),
    ("pisco", "Pisco", None, "Spirits", ("pisco",)),
    ("cachaca", "Cachaça", None, "Spirits", ("cachaça", "cachaca")),
    ("absinthe", "Absinthe", None, "Spirits", ("absinthe",)),
    # Liqueurs and aperitifs
    ("triple-sec", "Orange liqueur", None, "Liqueurs", ("triple sec", "cointreau", "grand marnier", "orange liqueur", "curacao")),
    ("blue-curacao", "Blue curaçao", None, "Liqueurs", ("blue curacao", "blue curaçao")),
    ("amaretto", "Amaretto", None, "Liqueurs", ("amaretto", "disaronno")),
    ("coffee-liqueur", "Coffee liqueur", None, "Liqueurs", ("kahlua", "kahlúa", "tia maria", "coffee liqueur", "mr black")),
    ("irish-cream", "Irish cream", None, "Liqueurs", ("baileys", "irish cream", "carolans")),
    ("peach-schnapps", "Peach schnapps", None, "Liqueurs", ("peach schnapps", "archers")),
    ("butterscotch-schnapps", "Butterscotch schnapps", None, "Liqueurs", ("butterscotch",)),
    ("apple-schnapps", "Sour apple schnapps", None, "Liqueurs", ("apple schnapps", "apple sourz", "sourz apple", "sour apple")),
    ("cherry-liqueur", "Cherry liqueur", None, "Liqueurs", ("cherry brandy", "cherry liqueur", "cherry heering")),
    ("maraschino", "Maraschino", None, "Liqueurs", ("maraschino", "luxardo")),
    ("creme-de-cassis", "Crème de cassis", None, "Liqueurs", ("cassis",)),
    ("creme-de-cacao", "Crème de cacao", None, "Liqueurs", ("crème de cacao", "creme de cacao", "chocolate liqueur")),
    ("creme-de-menthe", "Crème de menthe", None, "Liqueurs", ("menthe", "peppermint liqueur")),
    ("creme-de-mure", "Blackberry liqueur", None, "Liqueurs", ("crème de mûre", "creme de mure", "blackberry liqueur")),
    ("raspberry-liqueur", "Raspberry liqueur", None, "Liqueurs", ("chambord", "raspberry liqueur", "framboise")),
    ("elderflower-liqueur", "Elderflower liqueur", None, "Liqueurs", ("st germain", "st-germain", "elderflower liqueur")),
    ("melon-liqueur", "Melon liqueur", None, "Liqueurs", ("midori", "melon liqueur")),
    ("banana-liqueur", "Banana liqueur", None, "Liqueurs", ("banana liqueur", "crème de banane", "creme de banane")),
    ("hazelnut-liqueur", "Hazelnut liqueur", None, "Liqueurs", ("frangelico", "hazelnut liqueur")),
    ("galliano", "Galliano", None, "Liqueurs", ("galliano",)),
    ("chartreuse", "Chartreuse", None, "Liqueurs", ("chartreuse",)),
    ("benedictine", "Bénédictine", None, "Liqueurs", ("benedictine", "bénédictine")),
    ("drambuie", "Drambuie", None, "Liqueurs", ("drambuie",)),
    ("southern-comfort", "Southern Comfort", None, "Liqueurs", ("southern comfort",)),
    ("limoncello", "Limoncello", None, "Liqueurs", ("limoncello",)),
    ("sambuca", "Sambuca", None, "Liqueurs", ("sambuca",)),
    ("jagermeister", "Jägermeister", None, "Liqueurs", ("jägermeister", "jagermeister", "jager")),
    ("aperol", "Aperol", None, "Liqueurs", ("aperol",)),
    ("campari", "Campari", None, "Liqueurs", ("campari",)),
    ("sweet-vermouth", "Sweet vermouth", None, "Liqueurs", ("sweet vermouth", "rosso", "martini rosso", "red vermouth", "antica formula")),
    ("dry-vermouth", "Dry vermouth", None, "Liqueurs", ("dry vermouth", "extra dry vermouth", "noilly prat", "martini extra dry")),
    ("lillet", "Lillet Blanc", None, "Liqueurs", ("lillet",)),
    ("passion-fruit-liqueur", "Passion fruit liqueur", None, "Liqueurs", ("passoa", "passion fruit liqueur")),
    ("vanilla-liqueur", "Vanilla liqueur", None, "Liqueurs", ("licor 43", "vanilla liqueur")),
    ("pimms", "Pimm's", None, "Liqueurs", ("pimm",)),
    ("advocaat", "Advocaat", None, "Liqueurs", ("advocaat", "warninks")),
    ("tequila-rose", "Strawberry cream liqueur", None, "Liqueurs", ("tequila rose", "strawberry cream")),
    ("ouzo", "Ouzo", None, "Liqueurs", ("ouzo",)),
    ("schnapps-other", "Fruit schnapps", None, "Liqueurs", ("schnapps", "sourz")),
    # Wine, beer and cider
    ("sparkling-wine", "Sparkling wine", None, "Wine and beer", ("sparkling wine", "fizz", "crémant", "cremant")),
    ("prosecco", "Prosecco", "sparkling-wine", "Wine and beer", ("prosecco",)),
    ("champagne", "Champagne", "sparkling-wine", "Wine and beer", ("champagne", "moët", "moet", "veuve", "bollinger")),
    ("cava", "Cava", "sparkling-wine", "Wine and beer", ("cava",)),
    ("red-wine", "Red wine", None, "Wine and beer", ("red wine", "merlot", "shiraz", "syrah", "rioja", "cabernet", "malbec", "pinot noir", "côtes du rhône", "cotes du rhone", "sangiovese", "tempranillo", "zinfandel", "montepulciano", "chianti", "beaujolais")),
    ("white-wine", "White wine", None, "Wine and beer", ("white wine", "sauvignon", "chardonnay", "pinot grigio", "riesling", "albariño", "albarino", "chenin", "picpoul", "vinho verde")),
    ("rose-wine", "Rosé wine", None, "Wine and beer", ("rosé", "rose wine", "blush")),
    ("port", "Port", None, "Wine and beer", ("port",)),
    ("sherry", "Sherry", None, "Wine and beer", ("sherry", "fino", "amontillado", "harvey's")),
    ("beer", "Beer", None, "Wine and beer", ("beer",)),
    ("lager", "Lager", "beer", "Wine and beer", ("lager", "corona", "peroni", "stella", "heineken", "budweiser", "madri", "moretti", "carling", "tennent", "san miguel", "estrella", "cobra", "asahi", "kronenbourg", "coors", "pilsner", "pils", "sol", "desperados", "camden hells", "beck's", "becks")),
    ("ale", "Ale", "beer", "Wine and beer", ("ale", "ipa", "pale", "bitter", "brewdog", "punk", "doom bar", "hobgoblin")),
    ("stout", "Stout", "beer", "Wine and beer", ("stout", "guinness", "porter", "murphy")),
    ("cider", "Cider", None, "Wine and beer", ("cider", "strongbow", "kopparberg", "rekorderlig", "thatchers", "magners", "bulmers", "old mout", "aspall")),
    # Mixers
    ("tonic", "Tonic water", None, "Mixers", ("tonic", "fever-tree", "fever tree")),
    ("soda-water", "Soda water", None, "Mixers", ("soda water", "soda", "sparkling water", "club soda")),
    ("lemonade", "Lemonade", None, "Mixers", ("lemonade", "sprite", "7up", "7 up", "schweppes lemonade")),
    ("cola", "Cola", None, "Mixers", ("cola", "coke", "pepsi")),
    ("ginger-beer", "Ginger beer", None, "Mixers", ("ginger beer", "old jamaica", "fentimans ginger")),
    ("ginger-ale", "Ginger ale", None, "Mixers", ("ginger ale", "canada dry")),
    ("irn-bru", "Irn-Bru", None, "Mixers", ("irn-bru", "irn bru")),
    ("energy-drink", "Energy drink", None, "Mixers", ("red bull", "energy", "monster", "relentless")),
    ("orange-juice", "Orange juice", None, "Mixers", ("orange juice", "oj", "tropicana")),
    ("cranberry-juice", "Cranberry juice", None, "Mixers", ("cranberry",)),
    ("pineapple-juice", "Pineapple juice", None, "Mixers", ("pineapple juice", "pineapple")),
    ("apple-juice", "Apple juice", None, "Mixers", ("apple juice", "cloudy apple", "apple")),
    ("grapefruit-juice", "Grapefruit juice", None, "Mixers", ("grapefruit",)),
    ("tomato-juice", "Tomato juice", None, "Mixers", ("tomato juice", "clamato")),
    ("lime-cordial", "Lime cordial", None, "Mixers", ("lime cordial", "rose's lime")),
    ("elderflower-cordial", "Elderflower cordial", None, "Mixers", ("elderflower cordial", "elderflower presse", "elderflower pressé")),
    ("blackcurrant-cordial", "Blackcurrant cordial", None, "Mixers", ("ribena", "blackcurrant")),
    ("grenadine", "Grenadine", None, "Mixers", ("grenadine",)),
    ("passion-fruit", "Passion fruit", None, "Mixers", ("passion fruit", "passionfruit")),
    ("coconut-cream", "Coconut cream", None, "Mixers", ("coconut cream", "coconut milk", "coco lopez")),
    ("bitters", "Angostura bitters", None, "Mixers", ("bitters", "angostura")),
    ("worcestershire", "Worcestershire sauce", None, "Mixers", ("worcestershire", "lea & perrins")),
    ("hot-sauce", "Hot sauce", None, "Mixers", ("tabasco", "hot sauce", "sriracha")),
    # Fresh and kitchen
    ("lime", "Lime", None, "Fresh", ("lime",)),
    ("lemon", "Lemon", None, "Fresh", ("lemon",)),
    ("orange", "Orange", None, "Fresh", ("orange",)),
    ("mint", "Mint", None, "Fresh", ("mint",)),
    ("cucumber", "Cucumber", None, "Fresh", ("cucumber",)),
    ("strawberries", "Strawberries", None, "Fresh", ("strawberr",)),
    ("raspberries", "Raspberries", None, "Fresh", ("raspberr",)),
    ("berries", "Mixed berries", None, "Fresh", ("berries", "blackberr", "blueberr")),
    ("egg-white", "Egg white", None, "Fresh", ("egg white", "aquafaba", "eggs", "egg")),
    ("cream", "Cream", None, "Fresh", ("double cream", "single cream", "whipping cream", "cream")),
    ("squirty-cream", "Squirty cream", None, "Fresh", ("squirty", "whipped cream", "aerosol cream")),
    ("milk", "Milk", None, "Fresh", ("milk", "oat milk")),
    ("ice-cream", "Vanilla ice cream", None, "Fresh", ("ice cream",)),
    ("coffee", "Coffee", None, "Fresh", ("coffee", "nespresso")),
    ("espresso", "Espresso", "coffee", "Fresh", ("espresso",)),
    ("hot-chocolate", "Hot chocolate", None, "Fresh", ("hot chocolate", "cocoa", "galaxy")),
    ("tea", "Tea", None, "Fresh", ("tea",)),
    ("honey", "Honey", None, "Fresh", ("honey",)),
    ("spices", "Mulling spices", None, "Fresh", ("mulling", "cinnamon", "cloves", "star anise", "spices")),
    ("chocolate-sauce", "Chocolate sauce", None, "Fresh", ("chocolate sauce", "chocolate syrup")),
    ("caramel-sauce", "Caramel sauce", None, "Fresh", ("caramel",)),
    ("olives", "Olives", None, "Fresh", ("olive",)),
    ("cherries", "Cocktail cherry", None, "Fresh", ("cocktail cherr", "maraschino cherr", "cherries")),
    ("ginger", "Fresh ginger", None, "Fresh", ("fresh ginger", "root ginger")),
]

PANTRY = {"ice", "water", "sugar", "sugar-syrup", "salt"}

BY_ID = {row[0]: row for row in TYPES}
LABEL = {row[0]: row[1] for row in TYPES}
PARENT = {row[0]: row[2] for row in TYPES}
GROUP = {row[0]: row[3] for row in TYPES}


def ancestors(type_id: str) -> list[str]:
    """The type and everything it counts as: espresso is espresso and coffee."""
    chain = []
    while type_id and type_id not in chain:
        chain.append(type_id)
        type_id = PARENT.get(type_id)
    return chain


_RULES: list[tuple[re.Pattern, str]] = []
for _type, _label, _parent, _group, _words in TYPES:
    for _word in _words:
        # Whole words, allowing a plural, so "gin" never matches "ginger" and "lime" matches "limes".
        # A keyword that is a deliberate stem ("strawberr") matches any ending.
        _end = "" if _word.endswith(("berr", "cherr", "whisk")) else r"(?:s|es)?(?![a-z])"
        _RULES.append((re.compile(r"(?<![a-z])" + re.escape(_word) + _end), _type))
# Longer, more specific phrases win: "pink gin" before "gin", "ginger beer" before "beer".
_RULES.sort(key=lambda rule: -len(rule[0].pattern))


def guess_type(label: str) -> str | None:
    """The library type a stock item most likely is, from its name, or None."""
    text = label.casefold().replace("’", "'")
    for pattern, type_id in _RULES:
        if pattern.search(text):
            return type_id
    return None
