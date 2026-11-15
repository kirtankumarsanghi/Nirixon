import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProvider } from "../store";
import { Training } from "../views/Training";
import { ParentTraining } from "../views/ParentTraining";
import { TRAINING_QUIZ } from "../lib/trainingContent";
import { PARENT_QUIZ } from "../lib/roleTrainingContent";

beforeEach(() => {
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  window.scrollTo = () => {};
  try {
    window.localStorage.clear();
  } catch {
    /* restricted storage */
  }
});

describe("Frontline training", () => {
  it("opens sample cases and reveals the correct tier", async () => {
    render(
      <AppProvider>
        <Training />
      </AppProvider>,
    );
    expect(screen.getByRole("button", { name: /Sample cases/i })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /Monitor/i }));
    expect(await screen.findByText(/Correct tier/i)).toBeInTheDocument();
  });

  it("runs the practice quiz and shows a score", async () => {
    render(
      <AppProvider>
        <Training />
      </AppProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Practice quiz/i }));

    for (const question of TRAINING_QUIZ) {
      fireEvent.click(await screen.findByText(question.options[question.answer]));
      expect(await screen.findByText(/Why:/i)).toBeInTheDocument();
      fireEvent.click(
        screen.getByRole("button", {
          name: question.id === TRAINING_QUIZ[TRAINING_QUIZ.length - 1].id ? /See score/i : /Next/i,
        }),
      );
      await waitFor(() =>
        expect(screen.queryByText(question.question)).not.toBeInTheDocument(),
      );
    }

    expect(await screen.findByText(/Quiz complete/i)).toBeInTheDocument();
    expect(screen.getAllByText(/100%/).length).toBeGreaterThan(0);
  });
});

describe("Parent learn view", () => {
  it("switches age stages, toggles milestones, and runs the family quiz", async () => {
    render(
      <AppProvider>
        <ParentTraining />
      </AppProvider>,
    );
    expect(screen.getByRole("button", { name: /Guides/i })).toHaveAttribute("aria-pressed", "true");
    const schoolBtn = screen.getByRole("button", { name: /School age/i });
    fireEvent.click(schoolBtn);
    expect(schoolBtn).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText(/Ten minutes of reading together/i)).toBeInTheDocument();

    const milestoneBtn = screen.getByRole("button", { name: /Enjoys friends and school most days/i });
    fireEvent.click(milestoneBtn);
    expect(milestoneBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: /^Quick quiz$/i }));
    expect(await screen.findByText(PARENT_QUIZ[0].question)).toBeInTheDocument();
    expect(screen.getByText(/What every family should remember/i)).toBeInTheDocument();
  });
});

