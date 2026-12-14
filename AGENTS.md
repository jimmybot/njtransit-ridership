# Writing style

Always use the Oxford comma in lists of three or more items in app copy, documentation, comments, and replies. For example, write “bus, rail, and light rail.”

# Source documents

Always save every source used for project data under `data/raw/` before using it. This includes PDFs, workbooks, data feeds, and web pages used for ridership, fare recovery, route names, or division assignments. Keep the original file or a lossless snapshot. Use a new dated or versioned filename when a source changes so earlier results remain reproducible.

Add the local path, SHA-256 digest, and source URL or records-request origin to [the source inventory](data/raw/sources.csv). Document the relevant page or table and any transformation. Keep raw inputs separate from review files and derived outputs. A link, temporary download, or extracted table alone is insufficient.

Build from the archived copies, check that the sources are present and readable, and run the relevant offline checks. Include the raw inputs with the data changes when committing. If a source cannot be archived, identify the gap before using its data.
