import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Picker } from "./pickers";

afterEach(cleanup);

describe("Picker", () => {
  it("opens an all-subjects option without passing an empty value to Radix", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onChange = vi.fn();
    render(<Picker label="Subject Filter" value="math" onChange={onChange} options={[{ value: "", label: "All 10 Subjects" }, { value: "math", label: "Mathematics" }]} />);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Subject Filter" }), { key: "ArrowDown" });
    expect(await screen.findByRole("option", { name: "All 10 Subjects" })).toBeVisible();
    fireEvent.click(screen.getByRole("option", { name: "All 10 Subjects" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("returns the original class ID when choosing a class", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onChange = vi.fn();
    render(<Picker label="Class" value="c7" onChange={onChange} options={[{ value: "c7", label: "Basic 7" }, { value: "c8", label: "Basic 8" }]} />);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Class" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Basic 8" }));
    expect(onChange).toHaveBeenCalledWith("c8");
  });
});