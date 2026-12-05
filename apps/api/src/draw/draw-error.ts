export type DrawErrorCode = "TOO_FEW" | "NO_OPTIONS" | "BLOCKED";

export class DrawError extends Error {
  private constructor(
    readonly code: DrawErrorCode,
    message: string,
    readonly givers: readonly string[] = [],
    readonly receivers: readonly string[] = [],
  ) {
    super(message);
    this.name = "DrawError";
  }

  static tooFew(count: number, minimum: number): DrawError {
    return new DrawError("TOO_FEW", `Need at least ${minimum} participants, got ${count}`);
  }

  static noOptions(givers: readonly string[]): DrawError {
    return new DrawError("NO_OPTIONS", `No one left to give to for: ${givers.join(", ")}`, givers);
  }

  static blocked(givers: readonly string[], receivers: readonly string[]): DrawError {
    return new DrawError(
      "BLOCKED",
      `${givers.length} participants share only ${receivers.length} possible receivers`,
      givers,
      receivers,
    );
  }
}
