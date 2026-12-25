import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { TodoList } from "@/components/todo-list";

export const metadata: Metadata = { title: "Todo list", robots: { index: false, follow: false } };

export default function TodoPage() {
  return (
    <RequireAuth>
      <TodoList />
    </RequireAuth>
  );
}
