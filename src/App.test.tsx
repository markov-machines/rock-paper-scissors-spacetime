import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "./App";

afterEach(cleanup);

const playerSelect = (): HTMLSelectElement => screen.getByLabelText("Player") as HTMLSelectElement;

const openPlacementModal = (tileId = "1,1") => {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`Tile ${tileId}`, "i") }));
  return screen.getByRole("dialog", { name: new RegExp(`Place at ${tileId}`, "i") });
};

describe("App placement QOL", () => {
  it("selects players with number hotkeys", () => {
    render(<App />);

    expect(playerSelect()).toHaveValue("p1");
    fireEvent.keyDown(window, { key: "2" });
    expect(playerSelect()).toHaveValue("p2");
    fireEvent.keyDown(window, { key: "1" });
    expect(playerSelect()).toHaveValue("p1");
  });

  it("ignores number hotkeys while setup form fields have focus", () => {
    render(<App />);

    const widthInput = screen.getByLabelText("Width");
    widthInput.focus();
    fireEvent.keyDown(widthInput, { key: "2" });

    expect(playerSelect()).toHaveValue("p1");
  });

  it("opens a placement modal from a tile click", () => {
    render(<App />);

    const dialog = openPlacementModal("1,1");

    expect(dialog).toHaveTextContent("Current");
    expect(dialog).toHaveTextContent("Ordering as");
  });

  it("submits a modal order for the clicked tile and closes the modal", () => {
    render(<App />);
    const dialog = openPlacementModal("1,1");

    fireEvent.click(within(dialog).getByRole("button", { name: "Paper" }));
    fireEvent.change(within(dialog).getByLabelText("Deferral"), { target: { value: "1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Hidden Order" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("1 hidden declarations")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Remove hidden order-/ })).toBeInTheDocument();
  });

  it("keeps the modal open when validation fails", () => {
    render(<App />);

    let dialog = openPlacementModal("1,1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Hidden Order" }));

    dialog = openPlacementModal("1,1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add Hidden Order" }));

    expect(screen.getByRole("dialog", { name: /Place at 1,1/i })).toBeInTheDocument();
    expect(screen.getByText("That player already has an order for this tile on that resolve turn.")).toBeInTheDocument();
  });

  it("closes the modal with Escape without adding an order", () => {
    render(<App />);
    openPlacementModal("1,1");

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("0 hidden declarations")).toBeInTheDocument();
  });

  it("starts a configured hexagon map from setup", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Map"), { target: { value: "hexagon" } });
    fireEvent.change(screen.getByLabelText("Side length"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Start Configured" }));

    expect(screen.getByRole("img", { name: "Hexagon map" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Tile hex:0,0/i })).toBeInTheDocument();
  });
});
