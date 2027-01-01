package aws

import (
	_ "embed"
	"encoding/pem"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/addresses"
)

//go:embed stack.yaml
var stackTemplate string

// MaxStackBytes: the file stays under the size AWS accepts without a bucket (aws-overflow R5.14).
const MaxStackBytes = 51200

// TemplateSHA is the SHA-256 of the unfilled template, shown in crsp and in the file's description.
func TemplateSHA() string { return sum([]byte(stackTemplate)) }

// RenderStack fills the embedded template with the owner's choices and the CA certificate and names the file
// crsp-aws-<controller-id>.yaml. The file holds no secret: the CA certificate is public.
func RenderStack(version, controllerID, region string, lim Limits, caCertPEM []byte) StackFile {
	var caBody string
	if b, _ := pem.Decode(caCertPEM); b != nil {
		caBody = strings.TrimSpace(string(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: b.Bytes})))
	}
	caBody = strings.ReplaceAll(caBody, "\n", "\\n")
	r := strings.NewReplacer(
		"{{VERSION}}", version,
		"{{TEMPLATE_SHA}}", TemplateSHA(),
		"{{CONTROLLER}}", controllerID,
		"{{REGION}}", region,
		"{{TYPES}}", strings.Join(lim.InstanceTypes, ","),
		"{{MONTHLY}}", fmt.Sprintf("%g", lim.MonthlyUSD),
		"{{CA_HASH}}", CAHash(caCertPEM),
		"{{CA}}", caBody,
	)
	body := r.Replace(stackTemplate)
	return StackFile{Name: "crsp-aws-" + controllerID + ".yaml", Body: body, SHA256: sum([]byte(body)),
		OpenURL: addresses.AWSConsoleURL + "/cloudformation/home?region=" + region + "#/stacks/create"}
}
