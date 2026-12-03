import { MemoryRepository } from "./memory";
import { FirestoreRepository } from "./firestore";
import type { Repository } from "./types";
import { adminFirestore } from "../server/firebase-admin";

const globalForRepo = globalThis as unknown as { __repository?: Repository };

function backend(): "memory" | "firestore" {
  const configured = process.env.DATA_BACKEND;
  if (configured === "memory" || configured === "firestore") return configured;
  return process.env.NODE_ENV === "production" ? "firestore" : "memory";
}

/** Returns the process-wide repository, chosen by the DATA_BACKEND env var. */
export function getRepository(): Repository {
  if (!globalForRepo.__repository) {
    globalForRepo.__repository =
      backend() === "firestore" ? new FirestoreRepository(adminFirestore()) : new MemoryRepository();
  }
  return globalForRepo.__repository;
}

/** Test hook: replace the repository (e.g. with a fresh in-memory one). */
export function setRepository(repository: Repository | undefined) {
  globalForRepo.__repository = repository;
}
