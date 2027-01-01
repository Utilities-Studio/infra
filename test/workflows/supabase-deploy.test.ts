import { describe, expect, test } from "bun:test";

const workflowPath = ".github/workflows/supabase-deploy.yml";

async function readWorkflow(): Promise<string> {
  return Bun.file(workflowPath).text();
}

describe("supabase-deploy workflow inputs", () => {
  test("does not assign an empty-string default to the optional environment input", async () => {
    const workflow = await readWorkflow();

    const environmentInput = workflow.match(/environment:\n(?: {8}.+\n)+? {6}deploy_migrations:/);

    expect(environmentInput?.[0]).not.toContain('default: ""');
  });

  test("can skip pushing Supabase project config", async () => {
    const workflow = await readWorkflow();

    expect(workflow).toContain("skip_project_config_push:");
    expect(workflow).toContain('description: "Skip supabase config push"');
    expect(workflow).toContain("if: ${{ !inputs.skip_project_config_push }}");
    expect(workflow).toContain("run: supabase config push --yes");
  });

  test("confirms every remote Supabase write, which CLI v3 requires without a TTY", async () => {
    const workflow = await readWorkflow();

    expect(workflow).toContain("run: supabase functions deploy --yes");
    expect(workflow).not.toMatch(/run: supabase functions deploy\n/);
  });

  test("pushes migrations to the linked project, since CLI v3 db push targets the local stack by default", async () => {
    const workflow = await readWorkflow();

    expect(workflow).toContain("supabase db push --remote --include-all --include-seed --yes");
    expect(workflow).toContain("supabase db push --remote --include-all --yes");
    expect(workflow).not.toMatch(/supabase db push (?!--remote)/);
  });

  test("installs Supabase CLI 3.5.0 for deployment", async () => {
    const workflow = await readWorkflow();

    expect(workflow).toContain('uses: supabase/setup-cli@v3\n        with:\n          version: "3.5.0"');
  });

  test("links the project by positional ref", async () => {
    const workflow = await readWorkflow();

    expect(workflow).toContain("run: supabase link ${{ env.SUPABASE_PROJECT_ID }}");
    expect(workflow).not.toContain("--project-ref");
  });
});
