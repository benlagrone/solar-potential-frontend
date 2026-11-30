import React, { useState } from 'react';

const ZoneAssignmentForm = ({ plant, zones, onSubmit }) => {
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedZoneId) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        plantId: plant.id,
        zoneId: selectedZoneId,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="zone-assignment-form">
      <h3>Assign {plant.name} to a Zone</h3>

      <div className="form-group">
        <label htmlFor="zone-select">Select Zone:</label>
        <select
          id="zone-select"
          value={selectedZoneId}
          onChange={(e) => setSelectedZoneId(e.target.value)}
          required
        >
          <option value="">Choose a zone</option>
          {zones.map((zone) => (
            <option key={zone.id} value={zone.id}>
              {zone.name}
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        disabled={!selectedZoneId || isSubmitting}
        className="assign-button"
      >
        {isSubmitting ? 'Assigning...' : 'Assign to Zone'}
      </button>
    </form>
  );
};

export default ZoneAssignmentForm;