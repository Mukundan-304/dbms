const EARTH_RADIUS_KM = 6371.0088;

export function estimateDistanceKm(from, to) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(Number(to.latitude) - Number(from.latitude));
  const longitudeDelta = radians(Number(to.longitude) - Number(from.longitude));
  const fromLatitude = radians(Number(from.latitude));
  const toLatitude = radians(Number(to.latitude));
  const haversine = Math.min(1, Math.max(0,
    Math.sin(latitudeDelta / 2) ** 2
      + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2,
  ));
  const arc = 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
  return Number((EARTH_RADIUS_KM * arc).toFixed(1));
}
