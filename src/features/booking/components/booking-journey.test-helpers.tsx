import en from "../../../../messages/en.json";
import type { FleetCapacity } from "../model/cairo-schedule";
import {
  evaluateSimulatedVehicleSearch,
  type VehicleSearchService,
} from "../model/vehicle-search";

export const instantSearch: VehicleSearchService = async (query) =>
  evaluateSimulatedVehicleSearch(query);

export const testFleetCapacity: FleetCapacity = {
  maxPassengers: 6,
  maxLuggage: 5,
  classes: [
    { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
    { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
    { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
  ],
};

export const packageLabels = {
  pyramids: en.home.packages.pyramids,
  coast: en.home.packages.coast,
  settlement: en.home.packages.settlement,
  alexandria: en.home.packages.alexandria,
  october: en.home.packages.october,
  ramses: en.home.packages.ramses,
};
