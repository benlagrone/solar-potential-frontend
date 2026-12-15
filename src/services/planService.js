export const getPlanVersions = async () => {
  // This would normally fetch from an API
  // For now, returning mock data for demonstration
  return [
    {
      id: 'v1',
      name: 'Spring Plan 2023',
      date: '2023-03-15',
      plants: [
        { id: 'tomato', name: 'Tomato', type: 'vegetable' },
        { id: 'basil', name: 'Basil', type: 'herb' }
      ]
    },
    {
      id: 'v2',
      name: 'Summer Plan 2023',
      date: '2023-06-20',
      plants: [
        { id: 'tomato', name: 'Tomato', type: 'vegetable' },
        { id: 'basil', name: 'Basil', type: 'herb' },
        { id: 'pepper', name: 'Pepper', type: 'vegetable' }
      ]
    },
    {
      id: 'v3',
      name: 'Fall Plan 2023',
      date: '2023-09-10',
      plants: [
        { id: 'tomato', name: 'Tomato', type: 'vegetable' },
        { id: 'pepper', name: 'Pepper', type: 'vegetable' },
        { id: 'pumpkin', name: 'Pumpkin', type: 'vegetable' }
      ]
    }
  ];
};

export const comparePlanVersions = (version1, version2) => {
  // Compare two plan versions and return the differences
  const changes = {
    added: [],
    removed: [],
    modified: []
  };

  if (!version1.plants || !version2.plants) {
    return changes;
  }

  const plantIds1 = new Set(version1.plants.map(p => p.id));
  const plantIds2 = new Set(version2.plants.map(p => p.id));

  // Find added plants
  changes.added = version2.plants.filter(p => !plantIds1.has(p.id));

  // Find removed plants
  changes.removed = version1.plants.filter(p => !plantIds2.has(p.id));

  // Find modified plants (same id but different properties)
  changes.modified = version2.plants.filter(p => {
    const originalPlant = version1.plants.find(plant => plant.id === p.id);
    return originalPlant && JSON.stringify(originalPlant) !== JSON.stringify(p);
  });

  return changes;
};

export const comparePlans = (plan1, plan2) => {
  // Compare two plan versions and return the differences
  const changes = {
    added: [],
    removed: [],
    modified: []
  };

  if (!plan1.plants || !plan2.plants) {
    return changes;
  }

  const plantIds1 = new Set(plan1.plants.map(p => p.id));
  const plantIds2 = new Set(plan2.plants.map(p => p.id));

  // Find added plants
  changes.added = plan2.plants.filter(p => !plantIds1.has(p.id));

  // Find removed plants
  changes.removed = plan1.plants.filter(p => !plantIds2.has(p.id));

  // Find modified plants (same id but different properties)
  changes.modified = plan2.plants.filter(p => {
    const originalPlant = plan1.plants.find(plant => plant.id === p.id);
    return originalPlant && JSON.stringify(originalPlant) !== JSON.stringify(p);
  });

  return changes;
};