// PHASE-6 T05a (#317): directory browse surface suite (blueprint §3.1 row 2,
// PROTO-PHASE-6 as the visual binding). Covers the URL-as-source-of-truth
// filter flow, the truthful verified tick on every card (FEAT-005/ADR-0011),
// the honest wider-area fallback that keeps all other filters (glossary), and
// loading/empty/error states.

import {
  cleanup,
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeTestQueryClient } from "@/test/query-client";
import { QueryClientProvider } from "@tanstack/react-query";

import {
  LangProvider,
  useLang,
  __resetLangForTests,
} from "@/lib/i18n/LangContext";
import {
  DIRECTORIES_SPECIALTIES,
  type DirectorySearchView,
} from "@/lib/directory/search";
import { DirectoryBrowser } from "./DirectoryBrowser";

// The mocked router.push/replace commits to the same reactive store the mocked
// useSearchParams reads, so chip toggles and submits actually re-render the
// browser and re-key its fetch effect (single committed source of truth).
const navigation = vi.hoisted(() => {
  const state: { params: URLSearchParams } = { params: new URLSearchParams() };
  const listeners = new Set<() => void>();
  return {
    state,
    getParams: () => state.params,
    setParams(next: URLSearchParams) {
      state.params = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
});
const mockReplace = vi.fn((to: string) => {
  const [, qs] = to.split("?");
  navigation.setParams(new URLSearchParams(qs ?? ""));
});
const { searchDirectory } = vi.hoisted(() => ({ searchDirectory: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () =>
    useSyncExternalStore(
      navigation.subscribe,
      navigation.getParams,
      navigation.getParams,
    ),
}));

vi.mock("@/lib/directory/search", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/lib/directory/search")>();
  return { ...original, searchDirectory };
});

const { emitPartnerSelected } = vi.hoisted(() => ({
  emitPartnerSelected: vi.fn(),
}));

vi.mock("@/lib/directory/emit", () => ({ emitPartnerSelected }));

function view(
  items: DirectorySearchView["items"],
  fell_back = false,
): DirectorySearchView {
  return { items, fell_back };
}

function doctor(
  id: number,
  name: string,
  overrides: Partial<DirectorySearchView["items"][number]> = {},
): DirectorySearchView["items"][number] {
  return {
    partner_id: id,
    practice_name: name,
    partner_type: "doctor",
    specialty: "General Physician",
    area: null,
    distance_km: id,
    verified: true,
    consultation_fee: null,
    has_photo: false,
    ...overrides,
  };
}

function LangSwitcher() {
  const { lang, setLang } = useLang();
  return (
    <button type="button" onClick={() => setLang(lang === "en" ? "hi" : "en")}>
      {lang === "en" ? "\u0939\u093F\u0902" : "EN"}
    </button>
  );
}

const testQueryClientRef = { current: makeTestQueryClient() };
function QueryWrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={testQueryClientRef.current}>
      {children}
    </QueryClientProvider>
  );
}
const render: typeof rtlRender = (ui, options) =>
  rtlRender(ui, { wrapper: QueryWrapper, ...options });

beforeEach(() => {
  testQueryClientRef.current = makeTestQueryClient();
  navigation.setParams(new URLSearchParams());
  mockReplace.mockClear();
  searchDirectory.mockReset();
  emitPartnerSelected.mockClear();
  __resetLangForTests();
  document.documentElement.lang = "en";
});

afterEach(() => {
  cleanup();
});

describe("DirectoryBrowser loading the directory", () => {
  it("shows skeletons while the first search is in flight", () => {
    searchDirectory.mockReturnValue(new Promise(() => {}));

    render(<DirectoryBrowser />);

    expect(screen.getByTestId("directory-loading")).toBeInTheDocument();
    expect(screen.queryByTestId("directory-cards")).not.toBeInTheDocument();
    expect(screen.queryByTestId("directory-error")).not.toBeInTheDocument();
  });

  it("renders only verified cards - every card carries the truthful tick", async () => {
    searchDirectory.mockResolvedValueOnce(
      view([
        doctor(1, "Dr. A. Kumar"),
        {
          partner_id: 2,
          practice_name: "Sahyog Path Lab",
          partner_type: "lab",
          specialty: null,
          area: null,
          distance_km: 0.8,
          verified: true,
          consultation_fee: null,
        },
      ]),
    );

    render(<DirectoryBrowser />);

    await screen.findByTestId("directory-cards");
    expect(screen.getAllByTestId("directory-card")).toHaveLength(2);
    // One tick per card, each backed by the shared derivation.
    expect(screen.getAllByText("Verified")).toHaveLength(2);
    expect(screen.getByText("Dr. A. Kumar")).toBeInTheDocument();
    // Localised one-decimal distances.
    expect(screen.getByText("1.0 km")).toBeInTheDocument();
    expect(screen.getByText("0.8 km")).toBeInTheDocument();
    // Cards deep-link to the provider profile surface (T06).
    expect(screen.getByText("Dr. A. Kumar").closest("a")).toHaveAttribute(
      "href",
      "/providers/1",
    );
    expect(screen.getByText("Sahyog Path Lab").closest("a")).toHaveAttribute(
      "href",
      "/providers/2",
    );
    // Result count announced; no outside-area label without a fallback.
    expect(screen.getByText("2 providers found")).toBeInTheDocument();
    expect(screen.queryByTestId("outside-area")).not.toBeInTheDocument();
  });

  it("renders area in the card meta when the search response carries it", async () => {
    searchDirectory.mockResolvedValueOnce(
      view([doctor(1, "Dr. A. Kumar", { area: "Medininagar Rd" })]),
    );

    render(<DirectoryBrowser />);

    await screen.findByTestId("directory-cards");
    // Specialty + type now live on the specialty line; the area renders in the
    // practice line (clinic_name when declared, else area).
    expect(
      screen.getByText(/General Physician \u00b7 Doctors/),
    ).toBeInTheDocument();
    expect(screen.getByTestId("directory-card-practice")).toHaveTextContent(
      "Medininagar Rd",
    );
  });

  it("drops a false-tick row entirely - card and tick disappear together", async () => {
    searchDirectory.mockResolvedValueOnce(
      view([
        doctor(1, "Dr. Ghost", { verified: false }),
        doctor(2, "Dr. Real"),
      ]),
    );

    render(<DirectoryBrowser />);

    await screen.findByTestId("directory-cards");
    expect(screen.getByText("Dr. Real")).toBeInTheDocument();
    expect(screen.queryByText("Dr. Ghost")).not.toBeInTheDocument();
    expect(screen.getAllByTestId("directory-card")).toHaveLength(1);
    expect(screen.getAllByText("Verified")).toHaveLength(1);
  });
});

// #623 (FEAT-004): the specialty filter offered twenty values on the backend
// and four here, so sixteen specialties no patient could filter by. The chip
// row is asserted over the WHOLE vocabulary rather than a sample, because the
// failure mode this fixes was a silently short list.
describe("DirectoryBrowser specialty filter offers the whole vocabulary (#623)", () => {
  it("renders a chip for all twenty backend specialties", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. Smile")]));
    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    const chips = screen.getAllByTestId("specialty-chip");
    expect(chips.map((chip) => chip.textContent)).toEqual([
      ...DIRECTORIES_SPECIALTIES,
    ]);
    expect(chips).toHaveLength(20);
  });

  it("commits any of the twenty as the specialty filter, not just the first four", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. Smile")]));
    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    for (const specialty of [
      "General Surgeon",
      "Ophthalmologist",
      "Cardiologist",
      "Homeopathy Practitioner",
    ]) {
      mockReplace.mockClear();
      fireEvent.click(screen.getByRole("button", { name: specialty }));

      expect(searchDirectory).toHaveBeenLastCalledWith({
        q: "",
        partnerType: "doctor",
        specialty,
      });
      expect(mockReplace).toHaveBeenCalledWith(
        `/directory?type=doctor&${new URLSearchParams({ specialty })}`,
      );
    }
  });

  it("labels a card whose specialty is outside the legacy four truthfully", async () => {
    searchDirectory.mockResolvedValue(
      view([doctor(1, "Dr. Rao", { specialty: "Cardiologist" })]),
    );
    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    expect(screen.getByTestId("directory-cards")).toHaveTextContent(
      "Cardiologist",
    );
  });
});

describe("DirectoryBrowser filters as URL source of truth", () => {
  it("sends the committed filters to the search and mirrors them in chips", async () => {
    navigation.setParams(
      new URLSearchParams("type=doctor&specialty=General%20Physician&q=Kumar"),
    );
    searchDirectory.mockResolvedValueOnce(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser />);

    await screen.findByTestId("directory-cards");
    expect(searchDirectory).toHaveBeenCalledWith({
      q: "Kumar",
      partnerType: "doctor",
      specialty: "General Physician",
    });
    const [all, doctors, labs, chemists] = screen.getAllByTestId("type-chip");
    expect(all).toHaveAttribute("data-active", "false");
    expect(doctors).toHaveAttribute("data-active", "true");
    expect(labs).toHaveAttribute("data-active", "false");
    expect(chemists).toHaveAttribute("data-active", "false");
    // The search input preserves the committed query.
    expect(screen.getByDisplayValue("Kumar")).toBeInTheDocument();
  });

  it("replaces the URL and refetches when a type chip is toggled", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    fireEvent.click(screen.getByRole("button", { name: "Labs" }));

    expect(mockReplace).toHaveBeenCalledWith("/directory?type=lab");
    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "",
      partnerType: "lab",
      specialty: null,
    });
  });

  it("selects a specialty chip as an implied doctor search", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. Smile")]));

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    fireEvent.click(screen.getByRole("button", { name: "Dentist" }));

    expect(mockReplace).toHaveBeenCalledWith(
      "/directory?type=doctor&specialty=Dentist",
    );
    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "",
      partnerType: "doctor",
      specialty: "Dentist",
    });
  });

  it("does not fire a request for an in-progress but unsubmitted query", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");
    const calls = searchDirectory.mock.calls.length;

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "uncommitted" },
    });

    expect(screen.getByDisplayValue("uncommitted")).toBeInTheDocument();
    expect(searchDirectory.mock.calls).toHaveLength(calls);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("submits the query to the URL and refetches", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "  heart  " },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(mockReplace).toHaveBeenCalledWith("/directory?q=heart");
    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "heart",
      partnerType: null,
      specialty: null,
    });
  });

  it("hides specialty chips while a lab or chemist filter is active", () => {
    navigation.setParams(new URLSearchParams("type=chemist"));
    searchDirectory.mockResolvedValue(view([]));

    render(<DirectoryBrowser />);

    expect(screen.queryAllByTestId("specialty-chip")).toHaveLength(0);
    // Heading types the preset.
    expect(screen.getByTestId("directory-heading")).toHaveTextContent(
      "Find chemists near you",
    );
  });

  it.each([
    ["doctor", "doctor", "Find doctors near you"],
    ["labs", "lab", "Find labs near you"],
    ["chemists", "chemist", "Find chemists near you"],
  ])(
    "reads type=%s as the canonical %s filter",
    async (raw, canonical, heading) => {
      navigation.setParams(new URLSearchParams(`type=${raw}`));
      searchDirectory.mockResolvedValue(view([]));

      render(<DirectoryBrowser />);

      expect(screen.getByTestId("directory-heading")).toHaveTextContent(
        heading,
      );
      expect(searchDirectory).toHaveBeenCalledWith({
        q: "",
        partnerType: canonical,
        specialty: null,
      });
    },
  );
});

describe("DirectoryBrowser type-preset variants (T05b)", () => {
  it("pins the partner type from the preset and searches with it", async () => {
    searchDirectory.mockResolvedValueOnce(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser presetType="doctor" />);

    await screen.findByTestId("directory-cards");
    expect(searchDirectory).toHaveBeenCalledWith({
      q: "",
      partnerType: "doctor",
      specialty: null,
    });
    // The route is the type filter: heading types the preset and the type
    // chip row is suppressed.
    expect(screen.getByTestId("directory-heading")).toHaveTextContent(
      "Find doctors near you",
    );
    expect(screen.queryAllByTestId("type-chip")).toHaveLength(0);
    // Doctor presets keep the specialty chips for narrowing.
    expect(screen.getAllByTestId("specialty-chip").length).toBeGreaterThan(0);
  });

  it("keeps search and specialty commits on the variant route", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. Smile")]));

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "  heart  " },
    });
    fireEvent.submit(screen.getByRole("search"));

    expect(mockReplace).toHaveBeenCalledWith("/doctors?q=heart");
    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "heart",
      partnerType: "doctor",
      specialty: null,
    });

    fireEvent.click(screen.getByRole("button", { name: "Dentist" }));

    // The specialty commit preserves the already-committed query - the URL
    // stays the single source of truth for every filter.
    expect(mockReplace).toHaveBeenCalledWith(
      "/doctors?q=heart&specialty=Dentist",
    );
    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "heart",
      partnerType: "doctor",
      specialty: "Dentist",
    });
  });

  it("suppresses specialty chips on a non-doctor preset", () => {
    searchDirectory.mockResolvedValue(view([]));

    render(<DirectoryBrowser presetType="chemist" />);

    expect(screen.getByTestId("directory-heading")).toHaveTextContent(
      "Find chemists near you",
    );
    expect(screen.queryAllByTestId("type-chip")).toHaveLength(0);
    expect(screen.queryAllByTestId("specialty-chip")).toHaveLength(0);
  });

  it("ignores a URL type param while a preset pins the type", async () => {
    navigation.setParams(new URLSearchParams("type=lab"));
    searchDirectory.mockResolvedValueOnce(view([]));

    render(<DirectoryBrowser presetType="doctor" />);

    await waitFor(() =>
      expect(searchDirectory).toHaveBeenCalledWith({
        q: "",
        partnerType: "doctor",
        specialty: null,
      }),
    );
    expect(screen.queryAllByTestId("type-chip")).toHaveLength(0);
  });
});

describe("DirectoryBrowser empty, error and fallback states", () => {
  it("shows the no-results empty state and clears the search", async () => {
    navigation.setParams(new URLSearchParams("q=zzz"));
    searchDirectory.mockResolvedValue(view([]));

    render(<DirectoryBrowser />);

    expect(screen.getByDisplayValue("zzz")).toBeInTheDocument();
    expect(
      await screen.findByText("No providers found for this search"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(mockReplace).toHaveBeenCalledWith("/directory");
  });

  it("labels the wider-area fallback honestly and keeps every other filter", async () => {
    navigation.setParams(
      new URLSearchParams("type=doctor&specialty=Pediatrician&q=child"),
    );
    searchDirectory.mockResolvedValueOnce(
      view(
        [doctor(3, "Dr. Far", { specialty: "Pediatrician", distance_km: 42 })],
        true,
      ),
    );

    render(<DirectoryBrowser />);

    await screen.findByTestId("directory-cards");
    expect(screen.getByTestId("outside-area")).toBeInTheDocument();
    expect(
      screen.getByText("Showing providers outside your area"),
    ).toBeInTheDocument();
    // Every other filter is preserved in the URL-derived UI.
    expect(
      screen
        .getAllByTestId("type-chip")
        .find((c) => c.textContent === "Doctors"),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen
        .getAllByTestId("specialty-chip")
        .find((c) => c.textContent === "Pediatrician"),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByDisplayValue("child")).toBeInTheDocument();
    expect(screen.getByText("42.0 km")).toBeInTheDocument();
  });

  it("shows the error state and retries the search", async () => {
    searchDirectory
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser />);

    expect(await screen.findByTestId("directory-error")).toBeInTheDocument();
    expect(
      screen.getByText("We could not load the directory"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", {
        name: "Filter by provider type and specialty",
      }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByTestId("directory-cards")).toBeInTheDocument();
    expect(screen.getByText("Dr. A. Kumar")).toBeInTheDocument();
  });

  it("re-renders results in Hindi when the app locale flips (REQ-006)", async () => {
    searchDirectory.mockResolvedValueOnce(
      view([
        doctor(1, "Dr. A. Kumar", { partner_type: "chemist", specialty: null }),
      ]),
    );

    render(
      <LangProvider>
        <LangSwitcher />
        <DirectoryBrowser />
      </LangProvider>,
    );

    await screen.findByTestId("directory-cards");
    fireEvent.click(screen.getByRole("button", { name: "\u0939\u093F\u0902" }));

    expect(document.documentElement.lang).toBe("hi");
    expect(
      await screen.findByText(
        "\u0938\u0924\u094D\u092F\u093E\u092A\u093F\u0924",
      ),
    ).toBeInTheDocument(); // verified badge rendered in Hindi
  });
});

describe("DirectoryBrowser location indicator (#501/#510)", () => {
  it("keeps the static beachhead line on the public browse (no baseRoute)", () => {
    searchDirectory.mockReturnValue(new Promise(() => {}));

    render(<DirectoryBrowser />);

    expect(screen.getByTestId("directory-location")).toHaveTextContent(
      "Daltonganj",
    );
  });

  it("omits the static location line when embedded under a shell", () => {
    searchDirectory.mockReturnValue(new Promise(() => {}));

    render(<DirectoryBrowser baseRoute="/patient/find" />);

    expect(screen.queryByTestId("directory-location")).not.toBeInTheDocument();
  });
});

describe("DirectoryBrowser partner.selected emission (T6)", () => {
  it("fires the anonymous pick once per card tap in the browse surface", async () => {
    searchDirectory.mockResolvedValueOnce(
      view([
        doctor(1, "Dr. A. Kumar"),
        {
          partner_id: 2,
          practice_name: "Sahyog Path Lab",
          partner_type: "lab",
          specialty: null,
          area: null,
          distance_km: 0.8,
          verified: true,
          consultation_fee: null,
        },
      ]),
    );

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");

    // Rendering the browse surface alone emits nothing.
    expect(emitPartnerSelected).not.toHaveBeenCalled();

    // Tapping one card fires exactly one anonymous pick with its facts.
    fireEvent.click(screen.getByText("Dr. A. Kumar"));

    expect(emitPartnerSelected).toHaveBeenCalledTimes(1);
    expect(emitPartnerSelected).toHaveBeenCalledWith({
      partner_id: 1,
      partner_type: "doctor",
      source: "search_card",
    });

    // Tapping a different card fires a second, distinct pick.
    fireEvent.click(screen.getByText("Sahyog Path Lab"));
    expect(emitPartnerSelected).toHaveBeenCalledTimes(2);
    expect(emitPartnerSelected).toHaveBeenLastCalledWith({
      partner_id: 2,
      partner_type: "lab",
      source: "search_card",
    });
  });
});

describe("DirectoryBrowser sticky search, active chips, and FilterSheet (#967, FEAT-004)", () => {
  function chipByKey(key: string): HTMLElement {
    const chip = screen
      .getAllByTestId("active-filter-chip")
      .find((node) => node.dataset.filter === key);
    if (!chip) throw new Error(`no active chip for ${key}`);
    return chip;
  }

  it("renders the sticky search card (sticky ≤720px) with a Filters button that opens the sheet", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    const sticky = screen.getByTestId("search-sticky");
    expect(sticky.className).toContain("max-[720px]:sticky");
    expect(sticky.className).toContain("max-[720px]:top-16");

    fireEvent.click(screen.getByTestId("open-filters"));

    expect(await screen.findByTestId("filter-sheet")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("renders a dismissable chip for each committed param", () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));
    navigation.setParams(
      new URLSearchParams(
        "q=kumar&type=doctor&specialty=Pediatrician&location=Daltonganj",
      ),
    );

    render(<DirectoryBrowser />);

    // #966: the type is shown by the type chip row, not duplicated as an
    // active-filter chip below the search bar.
    expect(screen.getAllByTestId("active-filter-chip")).toHaveLength(3);
    expect(within(chipByKey("q")).getByText("kumar")).toBeInTheDocument();
    expect(screen.queryByTestId("dismiss-type")).not.toBeInTheDocument();
    expect(
      within(chipByKey("specialty")).getByText("Pediatrician"),
    ).toBeInTheDocument();
    expect(
      within(chipByKey("location")).getByText("Daltonganj"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Active filters" }),
    ).toBeInTheDocument();
  });

  it("dismiss removes only that param from the URL and refetches", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));
    navigation.setParams(
      new URLSearchParams(
        "q=kumar&type=doctor&specialty=Pediatrician&location=Daltonganj",
      ),
    );

    render(<DirectoryBrowser />);
    await screen.findByTestId("directory-cards");
    expect(searchDirectory).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("dismiss-specialty"));

    expect(mockReplace).toHaveBeenCalledWith(
      "/directory?q=kumar&type=doctor&location=Daltonganj",
    );
    await waitFor(() =>
      expect(searchDirectory).toHaveBeenLastCalledWith({
        q: "kumar",
        partnerType: "doctor",
        specialty: null,
      }),
    );
    expect(screen.queryByTestId("dismiss-specialty")).not.toBeInTheDocument();
    expect(screen.getByTestId("dismiss-location")).toBeInTheDocument();
  });

  it("integration: /doctors?specialty= returns filtered results; chip shows and dismiss works", async () => {
    const all = [
      doctor(1, "Dr. A. Kumar"),
      doctor(2, "Dr. B. Singh", { specialty: "Pediatrician" }),
    ];
    // Backend-faithful mock: the specialty param actually narrows the result
    // set, so the assertions prove filtering end to end through the URL.
    searchDirectory.mockImplementation(async ({ specialty }) =>
      view(all.filter((entry) => !specialty || entry.specialty === specialty)),
    );
    navigation.setParams(new URLSearchParams("specialty=General+Physician"));

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    expect(searchDirectory).toHaveBeenLastCalledWith({
      q: "",
      partnerType: "doctor",
      specialty: "General Physician",
    });
    expect(screen.getByText("Dr. A. Kumar")).toBeInTheDocument();
    expect(screen.queryByText("Dr. B. Singh")).not.toBeInTheDocument();
    expect(
      within(chipByKey("specialty")).getByText("General Physician"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("dismiss-specialty"));

    expect(mockReplace).toHaveBeenCalledWith("/doctors");
    await waitFor(() =>
      expect(searchDirectory).toHaveBeenLastCalledWith({
        q: "",
        partnerType: "doctor",
        specialty: null,
      }),
    );
    expect(await screen.findByText("Dr. B. Singh")).toBeInTheDocument();
    expect(screen.queryByTestId("active-filter-chip")).not.toBeInTheDocument();
  });

  it("specialty checkbox in the sheet commits ?specialty= and triggers a refetch", async () => {
    searchDirectory.mockResolvedValue(
      view([
        doctor(1, "Dr. A. Kumar"),
        doctor(2, "Dr. B. Singh", { specialty: "Pediatrician" }),
      ]),
    );

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    fireEvent.click(screen.getByTestId("open-filters"));
    await screen.findByTestId("filter-sheet");

    const dialog = within(screen.getByRole("dialog"));
    const row = dialog
      .getByText("Pediatrician")
      .closest('[data-testid="filter-check-row"]') as HTMLElement;
    fireEvent.click(within(row).getByTestId("filter-checkbox"));

    expect(mockReplace).toHaveBeenCalledWith("/doctors?specialty=Pediatrician");
    await waitFor(() =>
      expect(searchDirectory).toHaveBeenLastCalledWith({
        q: "",
        partnerType: "doctor",
        specialty: "Pediatrician",
      }),
    );
    expect(screen.getByTestId("dismiss-specialty")).toBeInTheDocument();
  });

  it("Reset in the sheet clears q, specialty, and location", async () => {
    searchDirectory.mockResolvedValue(view([doctor(1, "Dr. A. Kumar")]));
    navigation.setParams(
      new URLSearchParams("q=kumar&specialty=Pediatrician&location=Daltonganj"),
    );

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    fireEvent.click(screen.getByTestId("open-filters"));
    await screen.findByTestId("filter-sheet");
    fireEvent.click(screen.getByTestId("filter-reset"));

    expect(mockReplace).toHaveBeenCalledWith("/doctors");
    await waitFor(() =>
      expect(searchDirectory).toHaveBeenLastCalledWith({
        q: "",
        partnerType: "doctor",
        specialty: null,
      }),
    );
  });

  it("Show in the sheet closes it and keeps the result count label", async () => {
    searchDirectory.mockResolvedValue(
      view([doctor(1, "Dr. A. Kumar"), doctor(2, "Dr. B. Singh")]),
    );

    render(<DirectoryBrowser presetType="doctor" />);
    await screen.findByTestId("directory-cards");

    fireEvent.click(screen.getByTestId("open-filters"));
    await screen.findByTestId("filter-sheet");

    expect(screen.getByTestId("filter-show")).toHaveTextContent(
      "Show 2 doctors",
    );

    fireEvent.click(screen.getByTestId("filter-show"));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});
