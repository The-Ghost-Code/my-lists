// Each group has an audience, a category, a default icon and task labels.
const groups = [
  ['Kids', 'Morning', 'sun', [
    'Get out of bed', 'Put on clothes', 'Eat breakfast', 'Brush teeth in the morning',
    'Wash face', 'Brush hair', 'Take vitamins with a grown-up', 'Put on shoes', 'Put on a coat',
  ]],
  ['Kids', 'School', 'bag', [
    'Get school snacks', 'Fill water bottle', 'Get water bottle', 'Get school lunch',
    'Get stuffy', 'Pack backpack', 'Pack homework folder', 'Pack library books',
    'Pack gym shoes', 'Bring signed papers', 'Put backpack by the door',
    'Put away backpack and school things', 'Empty lunchbox', 'Put water bottle by the sink',
    'Give papers to a grown-up', 'Do homework', 'Read for 15 minutes', 'Pack for tomorrow',
  ]],
  ['Kids', 'Meals', 'dishes', [
    'Wash hands before eating', 'Set the table', 'Clean up breakfast', 'Clean up dinner',
    'Clear your dishes', 'Scrape food into the trash', 'Wipe your spot at the table',
    'Help with dishes', 'Put napkins on the table', 'Put snacks away',
  ]],
  ['Kids', 'Bedtime', 'moon', [
    'Take a bath', 'Take a shower', 'Put on pajamas', 'Brush teeth at night',
    'Floss teeth', 'Put dirty clothes in the hamper', 'Choose clothes for tomorrow',
    'Read a bedtime story', 'Find your stuffy', 'Turn off the light',
  ]],
  ['Kids', 'Bedroom & toys', 'basket', [
    'Make bed', 'Pick up toys', 'Pick up bedroom', 'Put books on the shelf',
    'Put away art supplies', 'Put game pieces back in the box', 'Put shoes away',
    'Fold pajamas', 'Put clean clothes away', 'Help with laundry', 'Match socks',
    'Put towels on hooks', 'Put away outdoor toys',
  ]],
  ['Kids', 'Helping at home', 'sparkles', [
    'Water the plants', 'Help sweep the floor', 'Wipe the table', 'Dust a low shelf',
    'Put recycling in the bin', 'Help fold towels', 'Put away the mail', 'Help carry groceries inside',
    'Help sort laundry', 'Put away clean utensils', 'Tidy the entryway',
  ]],
  ['Kids', 'Pets', 'pet', [
    'Feed and water Reser', 'Feed and water the dog', 'Fill the water bowl',
    'Put away pet toys', 'Help brush the dog', 'Help a grown-up walk the dog',
  ]],
  ['Adults', 'Meals & lunches', 'dishes', [
    'Make breakfast', 'Make lunches', 'Pack school lunches', 'Pack school snacks',
    'Fill kids’ water bottles', 'Plan dinners for the week', 'Prep vegetables',
    'Thaw ingredients for dinner', 'Make dinner', 'Pack leftovers', 'Prep tomorrow’s breakfast',
    'Wash lunchboxes', 'Wash water bottles', 'Clean up after dinner', 'Check the pantry',
  ]],
  ['Adults', 'Kids & school', 'bag', [
    'Give kids a bath or shower', 'Help kids brush teeth', 'Help kids get dressed',
    'Check school folders', 'Sign school forms', 'Check homework', 'Read with the kids',
    'Pack backpacks', 'Lay out school clothes', 'Check tomorrow’s school schedule',
    'Prepare for school drop-off', 'Pick up kids from school', 'Pack sports gear',
    'Wash school uniforms', 'Get pajamas ready', 'Put kids to bed',
  ]],
  ['Adults', 'Kitchen', 'dishes', [
    'Load the dishwasher', 'Run the dishwasher', 'Unload the dishwasher', 'Wash pots and pans',
    'Wipe kitchen counters', 'Clean the sink', 'Wipe the stovetop', 'Clean the microwave',
    'Clean the oven', 'Wipe cabinet fronts', 'Clean the fridge shelves', 'Check leftovers',
    'Wipe the dining table', 'Sweep the kitchen', 'Mop the kitchen floor',
    'Take out the kitchen trash', 'Replace the dish towels',
  ]],
  ['Adults', 'Laundry & bedrooms', 'basket', [
    'Sort laundry', 'Start a load of laundry', 'Move laundry to the dryer', 'Hang clothes to dry',
    'Fold laundry', 'Put laundry away', 'Wash towels', 'Change bed sheets', 'Wash bedding',
    'Make the beds', 'Tidy the bedrooms', 'Clear the nightstands', 'Vacuum under the beds',
    'Wash blankets', 'Put away seasonal clothes', 'Empty bedroom trash bins',
  ]],
  ['Adults', 'Bathrooms', 'clean', [
    'Clean the toilet', 'Scrub the bathtub', 'Clean the shower', 'Wipe the bathroom sink',
    'Clean the mirror', 'Mop the bathroom floor', 'Replace hand towels', 'Wash bath mats',
    'Refill hand soap', 'Restock toilet paper', 'Empty bathroom trash', 'Wipe bathroom counters',
  ]],
  ['Adults', 'Whole house', 'clean', [
    'Vacuum the carpets', 'Sweep hard floors', 'Mop the floors', 'Dust the furniture',
    'Dust the blinds', 'Wipe the baseboards', 'Clean the windows', 'Wipe light switches',
    'Clean doorknobs', 'Tidy the living room', 'Put away toys', 'Organize the entryway',
    'Vacuum the couch', 'Wash throw blankets', 'Clear the stairs', 'Take out the trash',
    'Take out recycling', 'Bring in the bins', 'Water houseplants', 'Sort the mail',
    'Declutter a drawer', 'Set aside donations', 'Change the air filter', 'Test smoke alarms',
  ]],
  ['Adults', 'Pets & outdoors', 'pet', [
    'Feed and water Reser', 'Feed and water the dog', 'Walk the dog', 'Wash pet bowls',
    'Brush the dog', 'Wash pet bedding', 'Pick up dog waste', 'Clean the litter box',
    'Sweep the porch', 'Water the garden', 'Pull weeds', 'Mow the lawn', 'Rake leaves',
    'Put away outdoor gear', 'Clean the car interior', 'Take bins to the curb',
  ]],
  ['Adults', 'Family planning', 'list', [
    'Review the family calendar', 'Schedule appointments', 'Pay household bills',
    'Check the school newsletter', 'Return library books', 'Prepare for tomorrow',
    'Plan a family outing', 'Pack bags for tomorrow', 'Check household supplies',
    'Arrange school pickup', 'Prepare clothes for the week', 'Set out recycling for pickup',
  ]],
];

const icons = {
  'Put on clothes': 'shirt', 'Eat breakfast': 'dishes', 'Brush teeth in the morning': 'tooth',
  'Brush teeth at night': 'tooth', 'Get school snacks': 'snack', 'Get stuffy': 'stuffy',
  'Find your stuffy': 'stuffy', 'Take a bath': 'bath', 'Take a shower': 'bath',
  'Give kids a bath or shower': 'bath', 'Help kids brush teeth': 'tooth',
  'Fill water bottle': 'water', 'Get water bottle': 'water', 'Fill kids’ water bottles': 'water',
  'Wash water bottles': 'water', 'Make bed': 'bed', 'Make the beds': 'bed',
  'Pick up toys': 'stuffy', 'Water the plants': 'plant', 'Water houseplants': 'plant',
};

export const builtInTasks = groups.flatMap(([audience, category, defaultIcon, labels]) =>
  labels.map(label => ({
    id: audience + '/' + label, audience, category, label, icon: icons[label] ?? defaultIcon,
    detail: label === 'Clear your dishes' ? 'Scrape leftover food into the trash.' : '',
  }))
);

export function findTasks(saved, audience, category, query) {
  const tasks = audience === 'Saved' ? saved : builtInTasks.filter(task => task.audience === audience);
  const words = query.trim().toLowerCase().split(/\s+/);
  return tasks.filter(task => {
    const text = [task.label, task.detail, task.category].join(' ').toLowerCase();
    return (!category || task.category === category) && words.every(word => text.includes(word));
  });
}
