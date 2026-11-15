
import { notFound } from "next/navigation";
import SwaggerClient from "./swagger-client";
import "swagger-ui-react/swagger-ui.css";

export default function SwaggerPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return <SwaggerClient />;
}
