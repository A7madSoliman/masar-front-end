import en from "../../../../messages/en.json";
import {
  evaluateSimulatedVehicleSearch,
  type VehicleSearchService,
} from "../model/vehicle-search";

export const instantSearch: VehicleSearchService = async (query) =>
  evaluateSimulatedVehicleSearch(query);

export const packageLabels = {
  pyramids: en.home.packages.pyramids,
  coast: en.home.packages.coast,
  settlement: en.home.packages.settlement,
  alexandria: en.home.packages.alexandria,
  october: en.home.packages.october,
  ramses: en.home.packages.ramses,
};
