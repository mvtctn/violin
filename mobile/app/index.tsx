import { Redirect } from "expo-router";
import { useToken } from "~/lib/data";
export default function Index() {
  return <Redirect href={useToken() ? "/dashboard" : "/login"} />;
}
