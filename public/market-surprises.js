export const marketSurprises = {
  a: [
    {title: 'The dash of cinnamon became a drift.', story: 'A supplier mixed up two labels and sent cinnamon instead of coffee beans. Crescent’s café smelled like a giant cinnamon roll, but it ran out of espresso before lunch.', lesson: 'A delivery mix-up can temporarily limit what a business can sell.'},
    {title: 'The cups had a tiny problem.', story: 'Crescent ordered takeaway cups and got a shipment sized for dolls. The team briefly considered serving 18 cups per latte, then delayed its takeaway launch.', lesson: 'The right supplies matter as much as having supplies at all.'},
    {title: 'The beans took the scenic route.', story: 'A driver followed the wrong map pin and delivered Crescent’s beans to a chess club. While the club debated its next move, the café had to pay extra for an emergency delivery.', lesson: 'A supply delay can raise costs even if the business still makes its sales.'},
    {title: 'Decaf took over the menu.', story: 'Crescent’s usual coffee shipment was held up, leaving only decaf. The café renamed it “Monday on Silent Mode,” but some morning customers took their orders elsewhere.', lesson: 'A substitute can help a business keep operating even when customers prefer the original.'},
    {title: 'Ice iced the launch.', story: 'Crescent announced an iced-coffee launch on the hottest day of the week. Its ice supplier sent one bag instead of a pallet, so most customers got a polite apology and a very warm alternative.', lesson: 'Running short of one ingredient can limit sales during a period of strong demand.'},
  ],
  b: [
    {title: 'The grips wouldn’t let go.', story: 'Orbit’s new handlebar grips came with extra-sticky glue. The test rider finished the ride, but the gloves chose to stay. Orbit paused deliveries while it swapped the grips.', lesson: 'A faulty component can delay a launch and add replacement costs.'},
    {title: 'The bells were louder than planned.', story: 'Orbit’s supplier sent bicycle bells that sounded like dinner gongs. Test rides turned heads, but the bikes couldn’t ship until the correct bells arrived.', lesson: 'A missing or unsuitable part can hold up an otherwise finished product.'},
    {title: 'The bike pump needed a holiday.', story: 'Orbit’s main supplier delivered pumps with the wrong valve. Staff spent launch morning searching for adapters instead of preparing bikes for customers.', lesson: 'Compatibility problems can add costs and slow down fulfillment.'},
    {title: 'The pedals were all left feet.', story: 'A packing mistake sent Orbit twice as many left pedals and no right ones. The bikes were nearly ready, provided the riders could pedal in circles with one leg.', lesson: 'Having plenty of inventory in the wrong mix can still leave a business unable to ship.'},
    {title: 'The seats were made for very small cyclists.', story: 'Orbit opened its latest shipment to find child-size saddles for its adult bikes. Its assembly team had a quiet afternoon while it waited for the right parts.', lesson: 'A mismatch in specifications can leave an assembly line idle.'},
  ],
};

export function pickSurprise(choice, previous, random = Math.random) {
  const options = marketSurprises[choice].map((_, index) => index).filter(index => index !== previous);
  return options[Math.floor(random() * options.length)];
}

const everySurprise = Object.entries(marketSurprises).flatMap(([choice, stories]) =>
  stories.map((_, index) => ({choice, index})));

export function nextSurpriseRound(round, random = Math.random) {
  const completed = round.length === everySurprise.length;
  const seen = completed ? round.slice(-1) : round;
  const remaining = everySurprise.filter(event =>
    !seen.some(previous => previous.choice === event.choice && previous.index === event.index));
  const next = remaining[Math.floor(random() * remaining.length)];
  return [...(completed ? [] : round), next];
}
