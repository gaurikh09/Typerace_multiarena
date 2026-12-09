const sections = [
  'The highway was quiet when the crew left the service station. A pale stripe of dawn caught the tops of the hills, and the road ahead turned gently between stands of pine. The driver kept a steady pace past the first marker, watching the lane lines instead of the speedometer. A maintenance van waited on the shoulder with its lights on. Beyond it, the trees thinned and the valley opened wide enough to see a ribbon of water far below.',
  'The road dropped toward the river and straightened at the bridge. Steel arches rose above the lanes in pairs, and their reflections broke apart wherever the current met a pier. A narrow footpath ran behind the guardrail, empty except for a cyclist stopped to take a picture. On the opposite bank, a freight train passed behind a row of warehouses. The car crossed the last expansion joint and climbed a short ramp toward the outskirts of the city.',
  'The first towers appeared between the trees. Morning light moved from window to window as the road curled past the station. Office workers gathered beneath a glass canopy, while a delivery truck pulled into a bay beside the avenue. Tall buildings gave way to smaller shops near the finish. The driver followed the last painted arrow, passed under the gantry, and finally eased off the accelerator.',
  'Farther downtown, wind carried the smell of coffee from a bakery tucked underneath an apartment block. A tram waited at the crossing, its passengers watching the cars roll by. The wider avenue turned into a narrow street between pale stone buildings. At each junction, the route markers pointed toward the waterfront. A line of fresh yellow paint curved around a planter and continued past the steps of the old library.',
  'At the end of the avenue, the river came back into view between two towers. The last bend opened onto a broad plaza where the finish line stretched across the lane. Flags moved lazily above the barriers. The driver took one last look at the road, held the wheel steady, and crossed the line as the first tram bell rang behind the crowd.',
];

export function enduranceText(minutes) {
  return {
    _id: minutes === 3 ? '744730000000000000000003' : '744730000000000000000005',
    body: sections.slice(0, minutes === 3 ? 3 : 5).join('\n\n'),
    mode: 'quotes',
    difficulty: minutes === 3 ? 'medium' : 'hard',
    source: 'River City Endurance',
    status: 'ACTIVE',
    enduranceMinutes: minutes,
  };
}
