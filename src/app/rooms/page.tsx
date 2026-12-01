import type { Metadata } from "next";
import { RoomsView } from "@/components/rooms-view";

export const metadata: Metadata = { title: "部屋・ブース" };

export default function RoomsPage() {
  return <RoomsView />;
}
