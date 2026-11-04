import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { CourseOverview } from "./course-overview";
import { MyProgress } from "./my-progress";

export default function StatsPage() {
  const { role } = useAuth();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-4xl px-4 py-8">
        {role === "admin" ? (
          <Tabs defaultValue="course">
            <TabsList>
              <TabsTrigger value="course">Curso</TabsTrigger>
              <TabsTrigger value="me">Mi progreso</TabsTrigger>
            </TabsList>
            <TabsContent value="course" className="mt-6">
              <CourseOverview />
            </TabsContent>
            <TabsContent value="me" className="mt-6">
              <MyProgress />
            </TabsContent>
          </Tabs>
        ) : (
          <MyProgress />
        )}
      </div>
    </div>
  );
}
